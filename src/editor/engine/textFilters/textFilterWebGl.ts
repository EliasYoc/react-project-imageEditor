import type { TextFilterId } from "../../model/types";
import { layoutAtlas, type AtlasSlot } from "../webgl/atlas";
import { bindFullScreenTriangle, startProgram } from "../webgl/program";
import { fitCanvas, readTileSide } from "../webgl/tiles";
import {
  BLUR_FRAGMENT_SHADER,
  TEXT_FILTER_VERTEX_SHADER,
  textFilterShader,
} from "./filterShaders";

/** Lado mayor de un texto, y del canvas donde se pintan todos juntos. */
const MAX_SIDE = 4096;

/** Hasta dónde llega el desenfoque de cada copia, en tamaños de letra. */
const EDGE_BLUR = 0.085;
const HALO_BLUR = 0.5;

/**
 * Píxeles por tamaño de letra de las copias desenfocadas: no tienen detalle, y
 * pequeñas cuestan menos. La del borde tiene más porque Metal saca de ella el
 * relieve: con menos, su reflejo sale dentado.
 */
const EDGE_PIXELS_PER_EM = 80;
const HALO_PIXELS_PER_EM = 36;
/** La del borde, mientras las letras se mueven: hay que hacerla en cada fotograma. */
const MOVING_EDGE_PIXELS_PER_EM = 40;

/**
 * El desenfoque de una sombra de canvas llega a 0 a su distancia (`shadowBlur`,
 * con una desviación de la mitad). El shader pesa `exp(-3k²)`: con este factor,
 * las dos desviaciones coinciden.
 */
const SHADOW_BLUR_REACH = 1.22;

/** Transparente alrededor de cada texto en el canvas: al copiarlo no se ve el de al lado. */
const SLOT_GAP = 2;

const FILTER_UNIFORMS = [
  "flipY",
  "lettersMap",
  "edgeMap",
  "haloMap",
  "shadowMap",
  "size",
  "extra",
  "lines",
  "textColor",
  "strokeColor",
  "hasStroke",
  "isAutoColor",
  "isGradient",
  "maxAlpha",
  "seed",
  "time",
  "shadowColor",
  "shadowOffset",
] as const;

const BLUR_UNIFORMS = ["flipY", "source", "reach"] as const;

interface Program<Uniform extends string> {
  program: WebGLProgram;
  uniforms: Record<Uniform, WebGLUniformLocation | null>;
}

/** Un texto ya pintado, en las texturas de las que salen los filtros. */
export interface TextTextures {
  /** El contexto del que son: con otro (si la GPU lo perdió) no valen. */
  gl: WebGLRenderingContext;
  width: number;
  height: number;
  /** Si sus copias desenfocadas tienen menos detalle (ver `createTextTextures`). */
  isMoving: boolean;
  letters: WebGLTexture;
  edge: WebGLTexture;
  halo: WebGLTexture;
  shadow: WebGLTexture | null;
}

/** De 0 a 1, sin multiplicar por el alfa. */
export type UnitRgba = readonly [number, number, number, number];

/** Lo que un filtro necesita saber de su texto. Las medidas, en tamaños de letra. */
export interface TextFilterLook {
  filter: TextFilterId;
  /** Lo que mide el dibujo, con sus márgenes, sin contar `extra`. */
  size: readonly [number, number];
  /** Lo que tiene de más, por cada lado, mientras las letras llegan de fuera. */
  extra: number;
  /** Dónde empieza la primera línea y cuánto mide cada una. */
  lines: readonly [number, number];
  textColor: UnitRgba;
  /** null: sin contorno, o del color de las letras. */
  strokeColor: UnitRgba | null;
  isAutoColor: boolean;
  isGradient: boolean;
  /** El alfa de lo más opaco que tiene el texto. */
  maxAlpha: number;
  /** Para que dos textos con el mismo filtro no vayan a la vez. */
  seed: number;
  shadow: { color: UnitRgba; offset: number } | null;
}

export interface TextFilterJob extends TextFilterLook {
  textures: TextTextures;
  /** El segundo de la vuelta (ver `textFilterTraits`). */
  seconds: number;
}

interface TextFilterRenderer {
  canvas: HTMLCanvasElement;
  gl: WebGLRenderingContext;
  maxSide: number;
  blur: Program<(typeof BLUR_UNIFORMS)[number]>;
  framebuffer: WebGLFramebuffer;
  /** Cómo obtener el programa de cada filtro que ya se empezó a compilar. */
  filters: Map<TextFilterId, PendingProgram<(typeof FILTER_UNIFORMS)[number]>>;
}

/** Espera a que el programa esté compilado, si no lo está. null: no compila. */
type PendingProgram<Uniform extends string> = () => Program<Uniform> | null;

const startNamedProgram = <Uniform extends string>(
  gl: WebGLRenderingContext,
  fragmentShader: string,
  names: readonly Uniform[]
): PendingProgram<Uniform> => {
  const finish = startProgram(gl, TEXT_FILTER_VERTEX_SHADER, fragmentShader);
  let result: Program<Uniform> | null | undefined;
  return () => {
    if (result !== undefined) return result;
    const program = finish();
    if (!program) return (result = null);
    bindFullScreenTriangle(gl, gl.getAttribLocation(program, "position"));
    return (result = {
      program,
      uniforms: Object.fromEntries(
        names.map((name) => [name, gl.getUniformLocation(program, name)])
      ) as Program<Uniform>["uniforms"],
    });
  };
};

/**
 * Crea el canvas, el contexto y el programa del desenfoque; null si el
 * navegador no tiene WebGL. Sin GPU también se crea (el navegador lo emula en
 * la CPU, más despacio): los filtros no tienen otra forma de pintarse.
 */
const createRenderer = (): TextFilterRenderer | null => {
  const canvas = document.createElement("canvas");
  canvas.width = 0;
  canvas.height = 0;
  const gl = canvas.getContext("webgl", {
    alpha: true,
    premultipliedAlpha: true,
    antialias: false,
    depth: false,
    stencil: false,
    // Mientras no toca otro fotograma (al arrastrar, o en pausa), los textos se
    // vuelven a copiar sin pintarlos.
    preserveDrawingBuffer: true,
  });
  if (!gl) return null;
  const blur = startNamedProgram(gl, BLUR_FRAGMENT_SHADER, BLUR_UNIFORMS)();
  if (!blur) return null;
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  return {
    canvas,
    gl,
    maxSide: readTileSide(gl, MAX_SIDE),
    blur,
    framebuffer: gl.createFramebuffer(),
    filters: new Map(),
  };
};

/** El pintor, que se crea la primera vez. null: no hay WebGL. */
let renderer: TextFilterRenderer | null | undefined;

const getRenderer = () => {
  // Si la GPU pierde el contexto (pasa en móviles), se crea otro.
  if (renderer?.gl.isContextLost()) renderer = undefined;
  if (renderer === undefined) renderer = createRenderer();
  return renderer;
};

/** El navegador puede pintar los filtros de texto (tiene WebGL). */
export const canPaintTextFilters = () => getRenderer() !== null;

/** Lado mayor que puede tener el dibujo de un texto. */
export const maxTextFilterSide = () => getRenderer()?.maxSide ?? MAX_SIDE;

/** Empieza a compilar el filtro si aún no se usó. */
const startFilter = (
  { gl, filters }: TextFilterRenderer,
  filter: TextFilterId
) => {
  let program = filters.get(filter);
  if (!program) {
    program = startNamedProgram(gl, textFilterShader(filter), FILTER_UNIFORMS);
    filters.set(filter, program);
  }
  return program;
};

/**
 * Compila los filtros que aún no se usaron, sin bloquear la página. Cada uno
 * tarda decenas de milisegundos: al deslizar la fila por primera vez, el paso
 * por cada uno daría un tirón.
 */
export const prepareTextFilters = (filters: readonly TextFilterId[]) => {
  const current = getRenderer();
  if (!current) return;
  for (const filter of filters) startFilter(current, filter);
};

/** El filtro compila en este equipo. Si no, el texto sale sin él. */
export const isTextFilterUsable = (filter: TextFilterId) => {
  const current = getRenderer();
  return current !== null && startFilter(current, filter)() !== null;
};

/** Una textura suavizada: con `source`, con su dibujo; si no, vacía. */
const createTexture = (
  gl: WebGLRenderingContext,
  width: number,
  height: number,
  source?: HTMLCanvasElement
) => {
  const texture = gl.createTexture();
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, texture);
  if (source) {
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
  } else {
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      width,
      height,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      null
    );
  }
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return texture;
};

/** Cambia el dibujo de una textura por otro del mismo tamaño. */
const updateTexture = (
  gl: WebGLRenderingContext,
  texture: WebGLTexture,
  source: HTMLCanvasElement
) => {
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, source);
  return texture;
};

/** Pinta en `target` lo de `source` desenfocado en una dirección. */
const blurInto = (
  { gl, blur, framebuffer }: TextFilterRenderer,
  source: WebGLTexture,
  target: WebGLTexture,
  { width, height }: { width: number; height: number },
  reach: readonly [number, number]
) => {
  gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
  gl.framebufferTexture2D(
    gl.FRAMEBUFFER,
    gl.COLOR_ATTACHMENT0,
    gl.TEXTURE_2D,
    target,
    0
  );
  gl.viewport(0, 0, width, height);
  gl.useProgram(blur.program);
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, source);
  gl.uniform1i(blur.uniforms.source, 0);
  gl.uniform1f(blur.uniforms.flipY, 1);
  gl.uniform2f(blur.uniforms.reach, reach[0], reach[1]);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
};

/**
 * Guarda en la GPU un texto ya pintado en `source` (sin su sombra) y sus copias
 * desenfocadas: el borde, el halo y, con `shadowBlur`, la sombra. Es lo caro, y
 * solo se hace al cambiar el texto (o en cada fotograma, mientras entra con su
 * animación): lo que pinta un filtro sale de aquí. null sin WebGL. Al terminar
 * con ellas, `releaseTextTextures`.
 *
 * Con `isMoving`, las copias tienen menos detalle. `previous` son las del
 * mismo texto, que ya no hacen falta: si miden lo mismo, se pinta encima, que
 * cuesta menos que crear otras.
 */
export const createTextTextures = (
  source: HTMLCanvasElement,
  pixelsPerEm: number,
  shadowBlur: number | null,
  {
    isMoving = false,
    previous = null,
  }: { isMoving?: boolean; previous?: TextTextures | null } = {}
): TextTextures | null => {
  const current = getRenderer();
  if (!current) return null;
  const { gl } = current;
  const { width, height } = source;
  const edgePixelsPerEm = isMoving
    ? MOVING_EDGE_PIXELS_PER_EM
    : EDGE_PIXELS_PER_EM;
  const canReuse =
    previous?.gl === gl &&
    previous.isMoving === isMoving &&
    previous.width === width &&
    previous.height === height;
  if (previous && !canReuse) releaseTextTextures(previous);
  const reused = canReuse ? previous : null;
  const letters = reused
    ? updateTexture(gl, reused.letters, source)
    : createTexture(gl, width, height, source);
  /** Una copia de `from` desenfocada `blur` tamaños de letra a lo ancho y a lo alto. */
  const blurredCopy = (
    from: WebGLTexture,
    blur: number,
    copyPixelsPerEm: number,
    into: WebGLTexture | null | undefined
  ) => {
    const reduction = Math.min(1, copyPixelsPerEm / pixelsPerEm);
    const size = {
      width: Math.max(1, Math.round(width * reduction)),
      height: Math.max(1, Math.round(height * reduction)),
    };
    const halfway = createTexture(gl, size.width, size.height);
    const copy = into ?? createTexture(gl, size.width, size.height);
    const reach = blur * pixelsPerEm;
    blurInto(current, from, halfway, size, [reach / width, 0]);
    blurInto(current, halfway, copy, size, [0, reach / height]);
    gl.deleteTexture(halfway);
    return copy;
  };
  const edge = blurredCopy(letters, EDGE_BLUR, edgePixelsPerEm, reused?.edge);
  const halo = blurredCopy(edge, HALO_BLUR, HALO_PIXELS_PER_EM, reused?.halo);
  const shadow =
    shadowBlur === null
      ? null
      : blurredCopy(
          letters,
          shadowBlur * SHADOW_BLUR_REACH,
          edgePixelsPerEm,
          reused?.shadow
        );
  return { gl, width, height, isMoving, letters, edge, halo, shadow };
};

/** Libera la memoria de la GPU de un texto que ya no se va a pintar. */
export const releaseTextTextures = (textures: TextTextures) => {
  const { gl, letters, edge, halo, shadow } = textures;
  for (const texture of [letters, edge, halo, shadow]) {
    gl.deleteTexture(texture);
  }
};

/** Las texturas son del contexto que se usa ahora. */
export const areTextTexturesUsable = (textures: TextTextures) =>
  textures.gl === getRenderer()?.gl;

const paintJob = (
  current: TextFilterRenderer,
  job: TextFilterJob,
  slot: AtlasSlot
) => {
  const { gl, canvas } = current;
  const filter = startFilter(current, job.filter)();
  if (!filter) return;
  const { program, uniforms } = filter;
  const { textures, textColor, shadow } = job;
  const strokeColor = job.strokeColor ?? textColor;
  gl.useProgram(program);
  gl.viewport(
    slot.x,
    canvas.height - slot.y - textures.height,
    textures.width,
    textures.height
  );
  const maps = [
    [uniforms.lettersMap, textures.letters],
    [uniforms.edgeMap, textures.edge],
    [uniforms.haloMap, textures.halo],
    // Sin sombra no se lee, pero tiene que haber alguna.
    [uniforms.shadowMap, textures.shadow ?? textures.edge],
  ] as const;
  maps.forEach(([location, texture], unit) => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.uniform1i(location, unit);
  });
  gl.uniform1f(uniforms.flipY, -1);
  gl.uniform2f(uniforms.size, ...job.size);
  gl.uniform1f(uniforms.extra, job.extra);
  gl.uniform2f(uniforms.lines, ...job.lines);
  gl.uniform3f(uniforms.textColor, textColor[0], textColor[1], textColor[2]);
  gl.uniform3f(
    uniforms.strokeColor,
    strokeColor[0],
    strokeColor[1],
    strokeColor[2]
  );
  gl.uniform1f(uniforms.hasStroke, Number(job.strokeColor !== null));
  gl.uniform1f(uniforms.isAutoColor, Number(job.isAutoColor));
  gl.uniform1f(uniforms.isGradient, Number(job.isGradient));
  gl.uniform1f(uniforms.maxAlpha, job.maxAlpha);
  gl.uniform1f(uniforms.seed, job.seed);
  gl.uniform1f(uniforms.time, job.seconds);
  const [r, g, b, a] = shadow?.color ?? [0, 0, 0, 0];
  gl.uniform4f(uniforms.shadowColor, r * a, g * a, b * a, a);
  gl.uniform1f(uniforms.shadowOffset, shadow?.offset ?? 0);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
};

/** El canvas con los textos pintados y dónde está cada uno. */
export interface PaintedTextFilters {
  canvas: HTMLCanvasElement;
  slots: readonly AtlasSlot[];
}

/**
 * Pinta los textos, cada uno con su filtro, juntos en el canvas de WebGL: el
 * navegador lo pasa al lienzo una vez, y no una por texto. Se quedan ahí hasta
 * la siguiente llamada. Con `canShrink`, el canvas se ajusta también si sobra.
 *
 * null si no caben juntos (o sin WebGL): hay que pintarlos de uno en uno.
 */
export const paintTextFilters = (
  jobs: readonly TextFilterJob[],
  canShrink: boolean
): PaintedTextFilters | null => {
  const current = getRenderer();
  if (!current) return null;
  const atlas = layoutAtlas(
    jobs.map(({ textures }) => ({
      x: 0,
      y: 0,
      // Uno tan grande como el canvas cabe solo.
      width: Math.min(textures.width + SLOT_GAP, current.maxSide),
      height: Math.min(textures.height + SLOT_GAP, current.maxSide),
    })),
    current.maxSide
  );
  if (!atlas) return null;
  const { gl, canvas } = current;
  fitCanvas(canvas, atlas, current.maxSide, canShrink);
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT);
  const slots = atlas.slots.filter((slot) => slot !== null);
  jobs.forEach((job, index) => paintJob(current, job, slots[index]));
  return { canvas, slots };
};
