import { createProgram } from "../webgl/program";
import type { PixelRect } from "../webgl/tiles";
import { DAB_FLOATS, GRAIN_TILE_SIDE, type GrainTile } from "./grainDabs";
import {
  COLOR_FRAGMENT_SHADER,
  COLOR_VERTEX_SHADER,
  DAB_FRAGMENT_SHADER,
  DAB_VERTEX_SHADER,
  INK_LOCATION,
  PLACEMENT_LOCATION,
} from "./grainShaders";
import { TIP_SIZE, createGrainTip, type GrainTipShape } from "./grainTip";
import { PAPER_SIZE } from "./paperGrain";

/** Las unidades de textura: el papel, la punta y la tinta sumada. */
const PAPER_UNIT = 0;
const TIP_UNIT = 1;
const ACCUMULATION_UNIT = 2;

/**
 * Sin `R16F`, la tinta se suma en 8 bits, de 0 a 1 / `RGBA8_SUM_SCALE`. Más
 * de 6 ya no se ve: el grafito es sólido (1 − e^−6 ≈ 99,8 %).
 */
const RGBA8_SUM_SCALE = 1 / 6;

/** Cómo se pinta un trazo: lo mismo para todos sus trozos. */
export interface GrainStyle {
  /** Color del trazo (0–1). */
  color: readonly [number, number, number];
  /** Las alturas del papel (`PAPER_SIZE` × `PAPER_SIZE`, ver `grainPapers.ts`). */
  paper: Uint8Array;
  /** Coordenada del papel = (píxel del destino − `paperOffset`) × `paperScale`. */
  paperOffset: readonly [number, number];
  paperScale: readonly [number, number];
  /**
   * El nivel de mipmap con que se lee el papel: el de la escala del
   * documento, también al exportar a más resolución.
   */
  paperLod: number;
  /** Ancho del paso entre el papel que toca el grafito y el que no. */
  softness: number;
  tip: GrainTipShape;
}

type DabUniform =
  | "regionOrigin"
  | "regionSize"
  | "paperOffset"
  | "paperScale"
  | "paperLod"
  | "softness";

type ColorUniform = "color";

interface Program<Uniform extends string> {
  program: WebGLProgram;
  uniforms: Record<Uniform, WebGLUniformLocation | null>;
}

/** Donde se suma la tinta de los sellos de un trozo. */
interface Accumulation {
  framebuffer: WebGLFramebuffer;
  /** Por cuánto se multiplica la tinta al guardarla (1 en `R16F`). */
  sumScale: number;
  /** Medio nivel de ruido contra el redondeo (0 en `R16F`). */
  quantum: number;
}

interface GrainPainter {
  /** De `GRAIN_TILE_SIDE` × `GRAIN_TILE_SIDE`: cada trozo se pasa a color en su esquina. */
  canvas: HTMLCanvasElement;
  gl: WebGL2RenderingContext;
  dabs: Program<DabUniform>;
  colors: Program<ColorUniform>;
  /** Los atributos de los sellos, de `dabBuffer`. */
  dabVertexArray: WebGLVertexArrayObject;
  dabBuffer: WebGLBuffer;
  /** Sin atributos: el triángulo del paso a color sale de gl_VertexID. */
  emptyVertexArray: WebGLVertexArrayObject;
  accumulation: Accumulation;
  /** El papel que tiene subido la textura del papel. */
  uploadedPaper: Uint8Array | null;
  /** La punta que tiene subida la textura de la punta. */
  uploadedTip: GrainTipShape | null;
}

/** Sube `data` (un canal de 8 bits, `side` × `side`) a la textura de la unidad activa. */
const uploadR8 = (
  gl: WebGL2RenderingContext,
  side: number,
  data: Uint8Array
) => {
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.texImage2D(
    gl.TEXTURE_2D,
    0,
    gl.R8,
    side,
    side,
    0,
    gl.RED,
    gl.UNSIGNED_BYTE,
    data
  );
};

/** Una textura que se queda en su unidad. */
const createTexture = (
  gl: WebGL2RenderingContext,
  unit: number,
  wrap: GLenum,
  minFilter: GLenum
) => {
  gl.activeTexture(gl.TEXTURE0 + unit);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, minFilter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
};

/**
 * El papel, con mipmaps: casi siempre se pinta más pequeño que su textura
 * (un grano mide menos de un píxel), y sin ellos saldría con ruido de más.
 * Sus alturas se suben con el primer trazo (`preparePaper`).
 */
const createPaperTexture = (gl: WebGL2RenderingContext) =>
  createTexture(gl, PAPER_UNIT, gl.REPEAT, gl.LINEAR_MIPMAP_LINEAR);

/**
 * La punta, sin mipmaps: en un sello pequeño, su versión reducida saldría
 * tan emborronada que el centro ya no apretaría del todo, y las líneas
 * finas se quedarían en puntos sueltos. Sus motas son ruido: leerlas
 * salteadas no se nota.
 */
const createTipTexture = (gl: WebGL2RenderingContext) =>
  createTexture(gl, TIP_UNIT, gl.CLAMP_TO_EDGE, gl.LINEAR);

/** El framebuffer de la tinta sumada, con una textura de `format`; null si no se puede pintar en ella. */
const createAccumulationTarget = (
  gl: WebGL2RenderingContext,
  format: GLenum
) => {
  const texture = gl.createTexture();
  gl.activeTexture(gl.TEXTURE0 + ACCUMULATION_UNIT);
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texStorage2D(gl.TEXTURE_2D, 1, format, GRAIN_TILE_SIDE, GRAIN_TILE_SIDE);
  const framebuffer = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
  gl.framebufferTexture2D(
    gl.FRAMEBUFFER,
    gl.COLOR_ATTACHMENT0,
    gl.TEXTURE_2D,
    texture,
    0
  );
  const isComplete =
    gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  if (isComplete) return framebuffer;
  gl.deleteFramebuffer(framebuffer);
  gl.deleteTexture(texture);
  return null;
};

/**
 * La tinta se suma en `R16F` (media precisión: los sellos dejan muy poco
 * cada uno); Safari en iOS tiene `EXT_color_buffer_half_float` desde la 14.
 * Si esta GPU no puede pintar en ella, en 8 bits con ruido contra el
 * redondeo (se ve algo más granulado, pero funciona).
 */
const createAccumulation = (
  gl: WebGL2RenderingContext
): Accumulation | null => {
  const canRenderHalfFloat =
    gl.getExtension("EXT_color_buffer_float") !== null ||
    gl.getExtension("EXT_color_buffer_half_float") !== null;
  const halfFloat = canRenderHalfFloat
    ? createAccumulationTarget(gl, gl.R16F)
    : null;
  if (halfFloat) return { framebuffer: halfFloat, sumScale: 1, quantum: 0 };
  const bytes = createAccumulationTarget(gl, gl.RGBA8);
  return (
    bytes && {
      framebuffer: bytes,
      sumScale: RGBA8_SUM_SCALE,
      quantum: 1 / 255,
    }
  );
};

const setUpDabProgram = (
  gl: WebGL2RenderingContext,
  program: WebGLProgram,
  accumulation: Accumulation
): Program<DabUniform> => {
  const location = (name: string) => gl.getUniformLocation(program, name);
  gl.useProgram(program);
  gl.uniform1i(location("tip"), TIP_UNIT);
  gl.uniform1i(location("paper"), PAPER_UNIT);
  gl.uniform1f(location("sumScale"), accumulation.sumScale);
  gl.uniform1f(location("quantum"), accumulation.quantum);
  return {
    program,
    uniforms: {
      regionOrigin: location("regionOrigin"),
      regionSize: location("regionSize"),
      paperOffset: location("paperOffset"),
      paperScale: location("paperScale"),
      paperLod: location("paperLod"),
      softness: location("softness"),
    },
  };
};

const setUpColorProgram = (
  gl: WebGL2RenderingContext,
  program: WebGLProgram,
  accumulation: Accumulation
): Program<ColorUniform> => {
  const location = (name: string) => gl.getUniformLocation(program, name);
  gl.useProgram(program);
  gl.uniform1i(location("accumulation"), ACCUMULATION_UNIT);
  gl.uniform1f(location("sumScale"), accumulation.sumScale);
  return { program, uniforms: { color: location("color") } };
};

/** Los dos atributos de cada sello, de un búfer con `DAB_FLOATS` números por sello. */
const createDabVertexArray = (gl: WebGL2RenderingContext) => {
  const vertexArray = gl.createVertexArray();
  const buffer = gl.createBuffer();
  gl.bindVertexArray(vertexArray);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  const stride = DAB_FLOATS * Float32Array.BYTES_PER_ELEMENT;
  gl.enableVertexAttribArray(PLACEMENT_LOCATION);
  gl.vertexAttribPointer(PLACEMENT_LOCATION, 4, gl.FLOAT, false, stride, 0);
  gl.vertexAttribDivisor(PLACEMENT_LOCATION, 1);
  gl.enableVertexAttribArray(INK_LOCATION);
  gl.vertexAttribPointer(
    INK_LOCATION,
    2,
    gl.FLOAT,
    false,
    stride,
    4 * Float32Array.BYTES_PER_ELEMENT
  );
  gl.vertexAttribDivisor(INK_LOCATION, 1);
  gl.bindVertexArray(null);
  return { vertexArray, buffer };
};

/** Crea el canvas, el contexto, los programas y las texturas; null si no hay WebGL 2. */
const createGrainPainter = (): GrainPainter | null => {
  const canvas = document.createElement("canvas");
  canvas.width = GRAIN_TILE_SIDE;
  canvas.height = GRAIN_TILE_SIDE;
  const gl = canvas.getContext("webgl2", {
    alpha: true,
    premultipliedAlpha: true,
    antialias: false,
    depth: false,
    stencil: false,
    // Cada trozo se copia justo después de pintarlo, como en «Fondo líquido».
    preserveDrawingBuffer: true,
  });
  if (!gl) return null;
  const accumulation = createAccumulation(gl);
  const dabProgram = createProgram(gl, DAB_VERTEX_SHADER, DAB_FRAGMENT_SHADER);
  const colorProgram = createProgram(
    gl,
    COLOR_VERTEX_SHADER,
    COLOR_FRAGMENT_SHADER
  );
  if (!accumulation || !dabProgram || !colorProgram) return null;
  createPaperTexture(gl);
  createTipTexture(gl);
  const { vertexArray, buffer } = createDabVertexArray(gl);
  gl.blendFunc(gl.ONE, gl.ONE);
  return {
    canvas,
    gl,
    dabs: setUpDabProgram(gl, dabProgram, accumulation),
    colors: setUpColorProgram(gl, colorProgram, accumulation),
    dabVertexArray: vertexArray,
    dabBuffer: buffer,
    emptyVertexArray: gl.createVertexArray(),
    accumulation,
    uploadedPaper: null,
    uploadedTip: null,
  };
};

/** El pintor, que se crea la primera vez. null: no hay WebGL 2. */
let painter: GrainPainter | null | undefined;

const getPainter = () => {
  // Si la GPU pierde el contexto (pasa en móviles), se crea otro: lo ya
  // pintado está en canvas 2D, y los trazos guardan sus puntos.
  if (painter?.gl.isContextLost()) painter = undefined;
  // Solo la primera vez (undefined): sin WebGL 2 (null) no se vuelve a
  // intentar en cada trazo.
  if (painter === undefined) painter = createGrainPainter();
  return painter;
};

/**
 * Si este navegador puede pintar los trazos de grano (WebGL 2 y los shaders
 * compilados). Crea el pintor que se usará al pintar.
 */
export const canPaintGrain = () => getPainter() !== null;

/**
 * Sube las alturas de `paper` si no son las que ya tiene. Casi nunca
 * cambian: el documento usa siempre el mismo papel, y las vistas previas
 * solo usan otro mientras el de verdad no ha llegado.
 */
const preparePaper = (painter: GrainPainter, paper: Uint8Array) => {
  if (painter.uploadedPaper === paper) return;
  const { gl } = painter;
  gl.activeTexture(gl.TEXTURE0 + PAPER_UNIT);
  uploadR8(gl, PAPER_SIZE, paper);
  gl.generateMipmap(gl.TEXTURE_2D);
  painter.uploadedPaper = paper;
};

/** Sube la textura de `tip` si no es la que ya tiene. */
const prepareTip = (painter: GrainPainter, tip: GrainTipShape) => {
  if (painter.uploadedTip === tip) return;
  const { gl } = painter;
  gl.activeTexture(gl.TEXTURE0 + TIP_UNIT);
  uploadR8(gl, TIP_SIZE, createGrainTip(tip));
  painter.uploadedTip = tip;
};

/**
 * La región ocupa la esquina de arriba a la izquierda del framebuffer (la
 * fila 0 de WebGL es la de abajo): así se copia del canvas desde (0, 0).
 */
const viewRegion = (gl: WebGL2RenderingContext, rect: PixelRect) =>
  gl.viewport(0, GRAIN_TILE_SIDE - rect.height, rect.width, rect.height);

/** Suma la tinta de todos los sellos de `tile` en la región `rect` de la acumulación. */
const accumulate = (
  painter: GrainPainter,
  tile: GrainTile,
  rect: PixelRect,
  style: GrainStyle
) => {
  const { gl, dabs, accumulation } = painter;
  preparePaper(painter, style.paper);
  prepareTip(painter, style.tip);
  gl.bindFramebuffer(gl.FRAMEBUFFER, accumulation.framebuffer);
  viewRegion(gl, rect);
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.useProgram(dabs.program);
  gl.uniform2f(dabs.uniforms.regionOrigin, rect.x, rect.y);
  gl.uniform2f(dabs.uniforms.regionSize, rect.width, rect.height);
  gl.uniform2f(dabs.uniforms.paperOffset, ...style.paperOffset);
  gl.uniform2f(dabs.uniforms.paperScale, ...style.paperScale);
  gl.uniform1f(dabs.uniforms.paperLod, style.paperLod);
  gl.uniform1f(dabs.uniforms.softness, style.softness);
  gl.bindVertexArray(painter.dabVertexArray);
  gl.bindBuffer(gl.ARRAY_BUFFER, painter.dabBuffer);
  gl.bufferData(
    gl.ARRAY_BUFFER,
    tile.dabs.subarray(0, tile.count * DAB_FLOATS),
    gl.STREAM_DRAW
  );
  gl.enable(gl.BLEND);
  gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, tile.count);
  gl.disable(gl.BLEND);
};

/** Pasa a color la región `rect` de la acumulación, en la misma esquina del canvas. */
const colorize = (
  painter: GrainPainter,
  rect: PixelRect,
  style: GrainStyle
) => {
  const { gl, colors } = painter;
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  viewRegion(gl, rect);
  gl.useProgram(colors.program);
  gl.uniform3f(colors.uniforms.color, ...style.color);
  gl.bindVertexArray(painter.emptyVertexArray);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
};

/**
 * Pinta en `target` (en sus píxeles, sin su transformación) la parte `rect`
 * de un trozo del trazo: suma la tinta de todos sus sellos, la pasa a color
 * y la copia con `drawImage` (con la opacidad y el modo de fusión de
 * `target`). Con `replace`, antes borra `rect` (el canvas del trazo en curso,
 * que solo tiene este trazo). false si no hay WebGL 2.
 *
 * Sin `putImageData`: en Safari, escribir con él en un canvas que ya se ha
 * copiado a otro pinta también en el otro (bug 256151 de WebKit).
 */
export const paintGrainTile = (
  target: CanvasRenderingContext2D,
  tile: GrainTile,
  rect: PixelRect,
  style: GrainStyle,
  replace: boolean
): boolean => {
  const current = getPainter();
  if (!current) return false;
  accumulate(current, tile, rect, style);
  colorize(current, rect, style);
  const { x, y, width, height } = rect;
  if (replace) target.clearRect(x, y, width, height);
  target.drawImage(current.canvas, 0, 0, width, height, x, y, width, height);
  return true;
};
