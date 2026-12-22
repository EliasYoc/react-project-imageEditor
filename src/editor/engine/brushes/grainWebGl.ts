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
import type { WatercolorLook } from "./presets";
import { createWatercolorFibers } from "./watercolorFibers";
import { WATERCOLOR_FRAGMENT_SHADER } from "./watercolorShaders";

/**
 * Las unidades de textura: el papel, la punta, la tinta sumada (la del
 * grafito y la de la acuarela, que guarda también el pigmento) y las fibras
 * del papel de la acuarela.
 */
const PAPER_UNIT = 0;
const TIP_UNIT = 1;
const ACCUMULATION_UNIT = 2;
const WATERCOLOR_ACCUMULATION_UNIT = 3;
const FIBER_UNIT = 4;

/**
 * Sin `R16F`, la tinta se suma en 8 bits, de 0 a 1 / `RGBA8_SUM_SCALE`. Más
 * de 6 ya no se ve: el grafito es sólido (1 − e^−6 ≈ 99,8 %).
 */
const RGBA8_SUM_SCALE = 1 / 6;

/** Cómo se pinta un trazo: lo mismo para todos sus trozos. */
export interface GrainStyle {
  /** Color del trazo (0–1). */
  color: readonly [number, number, number];
  /**
   * Las alturas del papel (`PAPER_SIZE` × `PAPER_SIZE`, ver `grainPapers.ts`).
   * null: el pincel no toca el papel.
   */
  paper: Uint8Array | null;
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
  /** Ruido contra los escalones al pasar a color, en densidad (0 = ninguno). */
  dither: number;
  /** El ruido cambia de un trazo a otro. */
  ditherSeed: number;
  /** Solo en la acuarela: cómo pasa a color (`WATERCOLOR_FRAGMENT_SHADER`). */
  watercolor?: WatercolorStyle;
}

/** Cómo pasa a color una acuarela con la transformación del destino. */
export interface WatercolorStyle {
  look: WatercolorLook;
  /**
   * Coordenada del ruido de las manchas = (píxel del destino − `paperOffset`)
   * × `mottleScale` + `mottleShift`.
   */
  mottleScale: readonly [number, number];
  mottleShift: readonly [number, number];
  /** Lo mismo, para el ruido que hace ondular el borde de la mancha. */
  edgeWaveScale: readonly [number, number];
  edgeWaveShift: readonly [number, number];
}

type DabUniform =
  | "usesPaper"
  | "regionOrigin"
  | "regionSize"
  | "paperOffset"
  | "paperScale"
  | "paperLod"
  | "softness"
  | "sumScale"
  | "quantum";

type ColorUniform = "color" | "regionOrigin" | "dither" | "ditherSeed";

type WatercolorUniform =
  | "color"
  | "regionOrigin"
  | "paperOffset"
  | "paperScale"
  | "paperLod"
  | "density"
  | "edgeWater"
  | "edgeSoftness"
  | "edgeWaviness"
  | "edgeWaveScale"
  | "edgeWaveShift"
  | "granulation"
  | "rimWidth"
  | "rimStrength"
  | "mottleScale"
  | "mottleShift"
  | "mottling"
  | "fiberStrength";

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

/** Lo que solo usa la acuarela: se crea con su primer trazo. */
interface WatercolorPainter {
  /**
   * Rojo: lo que mojan los sellos; verde: lo mismo por su pigmento; alfa: lo
   * adentro del trazo que cae cada píxel.
   */
  accumulation: Accumulation;
  colors: Program<WatercolorUniform>;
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
  /** undefined: aún no se ha pintado una acuarela; null: no se puede. */
  watercolor: WatercolorPainter | null | undefined;
  /** El papel que tiene subido la textura del papel. */
  uploadedPaper: Uint8Array | null;
  /** La punta que tiene subida la textura de la punta. */
  uploadedTip: GrainTipShape | null;
}

/**
 * Sube `data` (`side` × `side`, 8 bits por canal, con los canales de
 * `format`) a la textura de la unidad activa.
 */
const uploadBytes = (
  gl: WebGL2RenderingContext,
  side: number,
  data: Uint8Array,
  internalFormat: GLenum,
  format: GLenum
) => {
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.texImage2D(
    gl.TEXTURE_2D,
    0,
    internalFormat,
    side,
    side,
    0,
    format,
    gl.UNSIGNED_BYTE,
    data
  );
};

/** Sube `data` (un canal de 8 bits, `side` × `side`) a la textura de la unidad activa. */
const uploadR8 = (gl: WebGL2RenderingContext, side: number, data: Uint8Array) =>
  uploadBytes(gl, side, data, gl.R8, gl.RED);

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
 * Sus alturas se suben con el primer trazo que lo toca (`preparePaper`); hasta
 * entonces tiene un solo texel, porque WebGL avisa si se pinta con una textura
 * vacía.
 */
const createPaperTexture = (gl: WebGL2RenderingContext) => {
  createTexture(gl, PAPER_UNIT, gl.REPEAT, gl.LINEAR_MIPMAP_LINEAR);
  uploadR8(gl, 1, new Uint8Array(1));
};

/**
 * La punta, sin mipmaps: en un sello pequeño, su versión reducida saldría
 * tan emborronada que el centro ya no apretaría del todo, y las líneas
 * finas se quedarían en puntos sueltos. Sus motas son ruido: leerlas
 * salteadas no se nota.
 */
const createTipTexture = (gl: WebGL2RenderingContext) =>
  createTexture(gl, TIP_UNIT, gl.CLAMP_TO_EDGE, gl.LINEAR);

/**
 * El framebuffer de la tinta sumada, con una textura de `format` en la
 * unidad `unit`; null si no se puede pintar en ella.
 */
const createAccumulationTarget = (
  gl: WebGL2RenderingContext,
  unit: number,
  format: GLenum
) => {
  const texture = gl.createTexture();
  gl.activeTexture(gl.TEXTURE0 + unit);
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
 * La tinta se suma en media precisión (`halfFloatFormat`: `R16F`, o
 * `RGBA16F` en la acuarela), porque los sellos dejan muy poco cada uno;
 * Safari en iOS tiene `EXT_color_buffer_half_float` desde la 14. Si esta GPU
 * no puede pintar en ella, en 8 bits con ruido contra el redondeo (se ve algo
 * más granulado, pero funciona).
 */
const createAccumulation = (
  gl: WebGL2RenderingContext,
  unit: number,
  halfFloatFormat: GLenum
): Accumulation | null => {
  const canRenderHalfFloat =
    gl.getExtension("EXT_color_buffer_float") !== null ||
    gl.getExtension("EXT_color_buffer_half_float") !== null;
  const halfFloat = canRenderHalfFloat
    ? createAccumulationTarget(gl, unit, halfFloatFormat)
    : null;
  if (halfFloat) return { framebuffer: halfFloat, sumScale: 1, quantum: 0 };
  const bytes = createAccumulationTarget(gl, unit, gl.RGBA8);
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
  program: WebGLProgram
): Program<DabUniform> => {
  const location = (name: string) => gl.getUniformLocation(program, name);
  gl.useProgram(program);
  gl.uniform1i(location("tip"), TIP_UNIT);
  gl.uniform1i(location("paper"), PAPER_UNIT);
  return {
    program,
    uniforms: {
      usesPaper: location("usesPaper"),
      regionOrigin: location("regionOrigin"),
      regionSize: location("regionSize"),
      paperOffset: location("paperOffset"),
      paperScale: location("paperScale"),
      paperLod: location("paperLod"),
      softness: location("softness"),
      sumScale: location("sumScale"),
      quantum: location("quantum"),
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
  return {
    program,
    uniforms: {
      color: location("color"),
      regionOrigin: location("regionOrigin"),
      dither: location("dither"),
      ditherSeed: location("ditherSeed"),
    },
  };
};

const setUpWatercolorProgram = (
  gl: WebGL2RenderingContext,
  program: WebGLProgram,
  accumulation: Accumulation
): Program<WatercolorUniform> => {
  const location = (name: string) => gl.getUniformLocation(program, name);
  gl.useProgram(program);
  gl.uniform1i(location("accumulation"), WATERCOLOR_ACCUMULATION_UNIT);
  gl.uniform1i(location("paper"), PAPER_UNIT);
  gl.uniform1i(location("fibers"), FIBER_UNIT);
  gl.uniform1f(location("sumScale"), accumulation.sumScale);
  return {
    program,
    uniforms: {
      color: location("color"),
      regionOrigin: location("regionOrigin"),
      paperOffset: location("paperOffset"),
      paperScale: location("paperScale"),
      paperLod: location("paperLod"),
      density: location("density"),
      edgeWater: location("edgeWater"),
      edgeSoftness: location("edgeSoftness"),
      edgeWaviness: location("edgeWaviness"),
      edgeWaveScale: location("edgeWaveScale"),
      edgeWaveShift: location("edgeWaveShift"),
      granulation: location("granulation"),
      rimWidth: location("rimWidth"),
      rimStrength: location("rimStrength"),
      mottleScale: location("mottleScale"),
      mottleShift: location("mottleShift"),
      mottling: location("mottling"),
      fiberStrength: location("fiberStrength"),
    },
  };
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
    3,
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
  const accumulation = createAccumulation(gl, ACCUMULATION_UNIT, gl.R16F);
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
  // La tinta se suma; el alfa (lo adentro del trazo) se queda con el mayor.
  gl.blendEquationSeparate(gl.FUNC_ADD, gl.MAX);
  return {
    canvas,
    gl,
    dabs: setUpDabProgram(gl, dabProgram),
    colors: setUpColorProgram(gl, colorProgram, accumulation),
    dabVertexArray: vertexArray,
    dabBuffer: buffer,
    emptyVertexArray: gl.createVertexArray(),
    accumulation,
    watercolor: undefined,
    uploadedPaper: null,
    uploadedTip: null,
  };
};

/**
 * Las fibras de la acuarela, fijas al documento como el papel (con mipmaps,
 * por lo mismo: casi siempre se pintan más pequeñas que su textura).
 */
const createFiberTexture = (gl: WebGL2RenderingContext) => {
  createTexture(gl, FIBER_UNIT, gl.REPEAT, gl.LINEAR_MIPMAP_LINEAR);
  uploadR8(gl, PAPER_SIZE, createWatercolorFibers());
  gl.generateMipmap(gl.TEXTURE_2D);
};

/**
 * Crea lo que solo usa la acuarela: su acumulación (con el pigmento), las
 * fibras y su paso a color. null si no se puede.
 */
const createWatercolorPainter = (
  gl: WebGL2RenderingContext
): WatercolorPainter | null => {
  const accumulation = createAccumulation(
    gl,
    WATERCOLOR_ACCUMULATION_UNIT,
    gl.RGBA16F
  );
  const program = createProgram(
    gl,
    COLOR_VERTEX_SHADER,
    WATERCOLOR_FRAGMENT_SHADER
  );
  if (!accumulation || !program) return null;
  createFiberTexture(gl);
  return {
    accumulation,
    colors: setUpWatercolorProgram(gl, program, accumulation),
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

/** Lo de la acuarela, que se crea la primera vez. null: no se puede. */
const getWatercolorPainter = (painter: GrainPainter) => {
  if (painter.watercolor === undefined) {
    painter.watercolor = createWatercolorPainter(painter.gl);
  }
  return painter.watercolor;
};

/**
 * Si este navegador puede pintar los trazos de grano (WebGL 2 y los shaders
 * compilados) y, con `isWatercolor`, los de acuarela. Crea lo que se usará
 * al pintar.
 */
export const canPaintGrain = (isWatercolor = false) => {
  const current = getPainter();
  return (
    current !== null &&
    (!isWatercolor || getWatercolorPainter(current) !== null)
  );
};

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

/**
 * Sube la textura de `tip` si no es la que ya tiene. Tiene dos canales
 * (`TIP_CHANNELS`): lo que deja y lo adentro de su forma.
 */
const prepareTip = (painter: GrainPainter, tip: GrainTipShape) => {
  if (painter.uploadedTip === tip) return;
  const { gl } = painter;
  gl.activeTexture(gl.TEXTURE0 + TIP_UNIT);
  uploadBytes(gl, TIP_SIZE, createGrainTip(tip), gl.RG8, gl.RG);
  painter.uploadedTip = tip;
};

/**
 * La región ocupa la esquina de arriba a la izquierda del framebuffer (la
 * fila 0 de WebGL es la de abajo): así se copia del canvas desde (0, 0).
 */
const viewRegion = (gl: WebGL2RenderingContext, rect: PixelRect) =>
  gl.viewport(0, GRAIN_TILE_SIDE - rect.height, rect.width, rect.height);

/**
 * Suma la tinta de todos los sellos de `tile` en la región `rect` de
 * `accumulation`.
 */
const accumulate = (
  painter: GrainPainter,
  accumulation: Accumulation,
  tile: GrainTile,
  rect: PixelRect,
  style: GrainStyle
) => {
  const { gl, dabs } = painter;
  if (style.paper) preparePaper(painter, style.paper);
  prepareTip(painter, style.tip);
  gl.bindFramebuffer(gl.FRAMEBUFFER, accumulation.framebuffer);
  viewRegion(gl, rect);
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.useProgram(dabs.program);
  gl.uniform1f(dabs.uniforms.sumScale, accumulation.sumScale);
  gl.uniform1f(dabs.uniforms.quantum, accumulation.quantum);
  gl.uniform1i(dabs.uniforms.usesPaper, style.paper ? 1 : 0);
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
  gl.uniform2f(colors.uniforms.regionOrigin, rect.x, rect.y);
  gl.uniform1f(colors.uniforms.dither, style.dither);
  gl.uniform1f(colors.uniforms.ditherSeed, style.ditherSeed);
  gl.bindVertexArray(painter.emptyVertexArray);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
};

/** Como `colorize`, con el paso a color de la acuarela. */
const colorizeWatercolor = (
  painter: GrainPainter,
  { colors }: WatercolorPainter,
  rect: PixelRect,
  style: GrainStyle,
  {
    look,
    mottleScale,
    mottleShift,
    edgeWaveScale,
    edgeWaveShift,
  }: WatercolorStyle
) => {
  const { gl } = painter;
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  viewRegion(gl, rect);
  gl.useProgram(colors.program);
  gl.uniform3f(colors.uniforms.color, ...style.color);
  gl.uniform2f(colors.uniforms.regionOrigin, rect.x, rect.y);
  gl.uniform2f(colors.uniforms.paperOffset, ...style.paperOffset);
  gl.uniform2f(colors.uniforms.paperScale, ...style.paperScale);
  gl.uniform1f(colors.uniforms.paperLod, style.paperLod);
  gl.uniform1f(colors.uniforms.density, look.density);
  gl.uniform1f(colors.uniforms.edgeWater, look.edgeWater);
  gl.uniform1f(colors.uniforms.edgeSoftness, look.edgeSoftness);
  gl.uniform1f(colors.uniforms.edgeWaviness, look.edgeWaviness);
  gl.uniform2f(colors.uniforms.edgeWaveScale, ...edgeWaveScale);
  gl.uniform2f(colors.uniforms.edgeWaveShift, ...edgeWaveShift);
  gl.uniform1f(colors.uniforms.granulation, look.granulation);
  gl.uniform1f(colors.uniforms.rimWidth, look.rimWidth);
  gl.uniform1f(colors.uniforms.rimStrength, look.rimStrength);
  gl.uniform2f(colors.uniforms.mottleScale, ...mottleScale);
  gl.uniform2f(colors.uniforms.mottleShift, ...mottleShift);
  gl.uniform1f(colors.uniforms.mottling, look.mottling);
  gl.uniform1f(colors.uniforms.fiberStrength, look.fiberStrength);
  gl.bindVertexArray(painter.emptyVertexArray);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
};

/**
 * Suma la tinta de los sellos de `tile` en `rect` y la pasa a color en la
 * esquina del canvas del pintor. false si no se puede.
 */
const paintRegion = (
  painter: GrainPainter,
  tile: GrainTile,
  rect: PixelRect,
  style: GrainStyle
) => {
  if (!style.watercolor) {
    accumulate(painter, painter.accumulation, tile, rect, style);
    colorize(painter, rect, style);
    return true;
  }
  const watercolor = getWatercolorPainter(painter);
  if (!watercolor) return false;
  accumulate(painter, watercolor.accumulation, tile, rect, style);
  colorizeWatercolor(painter, watercolor, rect, style, style.watercolor);
  return true;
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
  if (!current || !paintRegion(current, tile, rect, style)) return false;
  const { x, y, width, height } = rect;
  if (replace) target.clearRect(x, y, width, height);
  target.drawImage(current.canvas, 0, 0, width, height, x, y, width, height);
  return true;
};
