import { createCanvas, get2dContext } from "../../../lib/canvas";
import { fitToMaxSide } from "../../../lib/helper";
import type { PhotoFilter, Size } from "../../model/types";
import { placeBubbles } from "./bubbles";
import { FRAGMENT_SHADER, VERTEX_SHADER } from "./shader";
import { toBokehColorUniform, toShaderParams } from "./shaderParams";

/** La foto que se filtra: la copia del lienzo, la de la exportación… */
export type FilterPhoto = HTMLImageElement | HTMLCanvasElement;

/**
 * Lado mayor con el que se filtra como mucho, aunque la GPU admita más (como
 * en el ejemplo). Una foto mayor se filtra reducida y se amplía después.
 */
const MAX_FILTER_SIDE = 4096;

interface FilterRenderer {
  canvas: HTMLCanvasElement;
  gl: WebGLRenderingContext;
  /** Lado mayor que pueden tener la textura y el canvas en esta GPU. */
  maxSide: number;
  /** La foto que hay ahora en la textura: si llega otra, se sube de nuevo. */
  photo: FilterPhoto | null;
  uniforms: Record<
    | "resolution"
    | "time"
    | "amount"
    | "options"
    | "mode"
    | "bubbles"
    | "bokehColors",
    WebGLUniformLocation | null
  >;
}

const compileShader = (
  gl: WebGLRenderingContext,
  type: GLenum,
  source: string
) => {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  return gl.getShaderParameter(shader, gl.COMPILE_STATUS) ? shader : null;
};

const linkProgram = (gl: WebGLRenderingContext) => {
  const vertex = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
  const fragment = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
  const program = gl.createProgram();
  if (!vertex || !fragment || !program) return null;
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  return gl.getProgramParameter(program, gl.LINK_STATUS) ? program : null;
};

/** Un solo triángulo que cubre todo el canvas (más barato que dos). */
const bindFullScreenTriangle = (
  gl: WebGLRenderingContext,
  program: WebGLProgram
) => {
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 3, -1, -1, 3]),
    gl.STATIC_DRAW
  );
  const position = gl.getAttribLocation(program, "position");
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
};

/** La textura de la foto: sin mipmaps, como pide WebGL 1 a un tamaño cualquiera. */
const bindPhotoTexture = (gl: WebGLRenderingContext) => {
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
};

const readMaxSide = (gl: WebGLRenderingContext) => {
  const [viewportWidth, viewportHeight] = gl.getParameter(
    gl.MAX_VIEWPORT_DIMS
  ) as Int32Array;
  return Math.min(
    MAX_FILTER_SIDE,
    gl.getParameter(gl.MAX_TEXTURE_SIZE) as number,
    gl.getParameter(gl.MAX_RENDERBUFFER_SIZE) as number,
    viewportWidth,
    viewportHeight
  );
};

/**
 * Crea el canvas, el contexto y el programa; null si el navegador no tiene
 * WebGL. Sin GPU también se crea (el navegador lo emula en la CPU, más
 * despacio): los filtros no tienen otra forma de pintarse.
 */
const createFilterRenderer = (): FilterRenderer | null => {
  const canvas = document.createElement("canvas");
  const gl = canvas.getContext("webgl", {
    alpha: true,
    premultipliedAlpha: true,
    antialias: false,
    depth: false,
    stencil: false,
  });
  if (!gl) return null;
  const program = linkProgram(gl);
  if (!program) return null;
  gl.useProgram(program);
  bindFullScreenTriangle(gl, program);
  bindPhotoTexture(gl);
  const location = (name: string) => gl.getUniformLocation(program, name);
  return {
    canvas,
    gl,
    maxSide: readMaxSide(gl),
    photo: null,
    uniforms: {
      resolution: location("resolution"),
      time: location("time"),
      amount: location("amount"),
      options: location("options"),
      mode: location("mode"),
      bubbles: location("bubbles"),
      bokehColors: location("bokehColors"),
    },
  };
};

/**
 * Para qué se pinta. Las miniaturas tienen su propio contexto: así no se
 * turnan la textura con el lienzo (subir la foto entera de nuevo en cada
 * paso de un slider).
 */
export type FilterPurpose = "document" | "thumbnail";

/** Los pintores, que se crean la primera vez. null: no hay WebGL. */
const renderers: Record<FilterPurpose, FilterRenderer | null | undefined> = {
  document: undefined,
  thumbnail: undefined,
};

const getRenderer = (purpose: FilterPurpose) => {
  // Si la GPU pierde el contexto (pasa en móviles), se crea otro.
  if (renderers[purpose]?.gl.isContextLost()) renderers[purpose] = undefined;
  renderers[purpose] ??= createFilterRenderer();
  return renderers[purpose];
};

/** El navegador puede pintar los filtros (tiene WebGL). */
export const canPaintFilters = () => getRenderer("document") !== null;

const isTooBig = (size: Size, maxSide: number) =>
  Math.max(size.width, size.height) > maxSide;

/** `size` en píxeles enteros, reducido si pasa de `maxSide`. */
const fitInside = (size: Size, maxSide: number): Size => {
  const fitted = isTooBig(size, maxSide) ? fitToMaxSide(size, maxSide) : size;
  return {
    width: Math.max(1, Math.round(fitted.width)),
    height: Math.max(1, Math.round(fitted.height)),
  };
};

/**
 * Copia de la foto para filtrarla al tamaño `size` (al exportar): escalada
 * una sola vez y, como mucho, del lado con que se filtra. Es un canvas, así
 * que el navegador ya ha aplicado la orientación de la foto (EXIF). Al
 * terminar, `releaseFilterPhoto`.
 */
export const copyPhotoForFilter = (photo: FilterPhoto, size: Size) => {
  const copy = createCanvas(fitInside(size, MAX_FILTER_SIDE));
  get2dContext(copy).drawImage(photo, 0, 0, copy.width, copy.height);
  return copy;
};

/** Sube la foto a la textura si no es la que ya tiene. */
const uploadPhoto = (renderer: FilterRenderer, photo: FilterPhoto) => {
  if (renderer.photo === photo) return;
  const { gl, maxSide } = renderer;
  let source: FilterPhoto = photo;
  if (isTooBig(photo, maxSide)) {
    source = createCanvas(fitInside(photo, maxSide));
    get2dContext(source).drawImage(photo, 0, 0, source.width, source.height);
  }
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
  renderer.photo = photo;
};

const resizeCanvas = (
  { canvas, gl }: FilterRenderer,
  { width, height }: Size
) => {
  if (canvas.width === width && canvas.height === height) return;
  canvas.width = width;
  canvas.height = height;
  gl.viewport(0, 0, width, height);
};

const uploadFilter = (
  { gl, uniforms }: FilterRenderer,
  filter: PhotoFilter,
  { width, height }: Size,
  seconds: number
) => {
  const { mode, amount, options } = toShaderParams(filter);
  gl.uniform2f(uniforms.resolution, width, height);
  gl.uniform1f(uniforms.time, seconds);
  gl.uniform1f(uniforms.amount, amount);
  gl.uniform4fv(uniforms.options, options);
  gl.uniform1i(uniforms.mode, mode);
  if (filter.id === "bubbles") {
    gl.uniform4fv(
      uniforms.bubbles,
      placeBubbles(filter.settings, seconds, { width, height })
    );
  }
  if (filter.id === "bokeh") {
    gl.uniform3fv(
      uniforms.bokehColors,
      toBokehColorUniform(filter.settings.colors)
    );
  }
};

/**
 * Pinta la foto con el filtro, a los `seconds` segundos si es animado, en
 * un canvas de WebGL con las proporciones de `size` (reducido si la GPU no
 * llega a tanto) y lo devuelve. Hay que copiarlo enseguida, en la misma
 * tarea: el siguiente fotograma lo vuelve a pintar. null si no hay WebGL.
 *
 * La foto se guarda en la textura mientras siga siendo la misma: no debe
 * cambiar de contenido después de pasarla.
 */
export const paintFilterWithWebGl = (
  photo: FilterPhoto,
  filter: PhotoFilter,
  size: Size,
  seconds: number,
  purpose: FilterPurpose
): HTMLCanvasElement | null => {
  const renderer = getRenderer(purpose);
  if (!renderer) return null;
  const fitted = fitInside(size, renderer.maxSide);
  uploadPhoto(renderer, photo);
  resizeCanvas(renderer, fitted);
  uploadFilter(renderer, filter, fitted, seconds);
  renderer.gl.drawArrays(renderer.gl.TRIANGLES, 0, 3);
  return renderer.canvas;
};

/**
 * Olvida la foto que tiene la textura (p. ej. la copia a tamaño completo de
 * una exportación), para que el navegador pueda liberarla.
 */
export const releaseFilterPhoto = (photo: FilterPhoto) => {
  for (const renderer of Object.values(renderers)) {
    if (renderer?.photo !== photo) continue;
    const { gl } = renderer;
    // Una textura de 1 × 1 en lugar de la foto.
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      1,
      1,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      null
    );
    renderer.photo = null;
  }
};
