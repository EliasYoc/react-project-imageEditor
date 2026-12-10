import { layoutAtlas, type AtlasLayout, type AtlasSlot } from "./gooeyAtlas";
import {
  MAX_GOOEY_CORNERS,
  type GooeyScene,
  type PixelRect,
} from "./gooeyGeometry";
import { FRAGMENT_SHADER, VERTEX_SHADER } from "./shader";

/**
 * Lado mayor del canvas de WebGL. Un grupo más grande (al exportar a mucha
 * resolución) se pinta por trozos: así la memoria no crece con la salida.
 */
const MAX_TILE_SIDE = 2048;

/** El canvas crece de este en este: no hace falta crearlo de nuevo en cada paso de un arrastre. */
const CANVAS_SIZE_STEP = 256;

type UniformName =
  | "boxCount"
  | "boxInfo"
  | "boxBounds"
  | "boxColors"
  | "reach"
  | "owner"
  | "origin";

interface GooeyRenderer {
  canvas: HTMLCanvasElement;
  gl: WebGL2RenderingContext;
  /** Lado mayor que pueden tener los trozos en esta GPU. */
  tileSide: number;
  uniforms: Record<UniformName, WebGLUniformLocation | null>;
  /** La escena cuyos datos tiene el shader. */
  uploadedScene: GooeyScene | null;
  /**
   * Dónde están en el canvas las partes de cada caja de `uploadedScene`, ya
   * pintadas. null si no caben juntas: cada una se pinta al copiarla.
   */
  atlas: AtlasLayout | null;
}

const compileShader = (
  gl: WebGL2RenderingContext,
  type: GLenum,
  source: string
) => {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return shader;
  // Un shader que no compila es un error del código: que se vea.
  console.error(gl.getShaderInfoLog(shader));
  return null;
};

const linkProgram = (gl: WebGL2RenderingContext) => {
  const vertex = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
  const fragment = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
  const program = gl.createProgram();
  if (!vertex || !fragment || !program) return null;
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  if (gl.getProgramParameter(program, gl.LINK_STATUS)) return program;
  console.error(gl.getProgramInfoLog(program));
  return null;
};

/** Un solo triángulo que cubre todo el canvas (más barato que dos). */
const bindFullScreenTriangle = (
  gl: WebGL2RenderingContext,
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

/** La textura de las esquinas: dos filas de texels RGBA de 32 bits, sin filtrar. */
const createCornersTexture = (gl: WebGL2RenderingContext) => {
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, MAX_GOOEY_CORNERS, 2);
};

const readTileSide = (gl: WebGL2RenderingContext) => {
  const [viewportWidth, viewportHeight] = gl.getParameter(
    gl.MAX_VIEWPORT_DIMS
  ) as Int32Array;
  return Math.min(
    MAX_TILE_SIDE,
    gl.getParameter(gl.MAX_RENDERBUFFER_SIZE) as number,
    viewportWidth,
    viewportHeight
  );
};

/** Crea el canvas, el contexto y el programa; null si no hay WebGL 2. */
const createGooeyRenderer = (): GooeyRenderer | null => {
  const canvas = document.createElement("canvas");
  canvas.width = 0;
  canvas.height = 0;
  const gl = canvas.getContext("webgl2", {
    alpha: true,
    premultipliedAlpha: true,
    antialias: false,
    depth: false,
    stencil: false,
    // Para volver a copiar la última escena sin pintarla otra vez.
    preserveDrawingBuffer: true,
  });
  if (!gl) return null;
  const program = linkProgram(gl);
  if (!program) return null;
  gl.useProgram(program);
  bindFullScreenTriangle(gl, program);
  createCornersTexture(gl);
  gl.uniform1i(gl.getUniformLocation(program, "corners"), 0);
  gl.enable(gl.SCISSOR_TEST);
  gl.clearColor(0, 0, 0, 0);
  const location = (name: string) => gl.getUniformLocation(program, name);
  return {
    canvas,
    gl,
    tileSide: readTileSide(gl),
    uniforms: {
      boxCount: location("boxCount"),
      boxInfo: location("boxInfo"),
      boxBounds: location("boxBounds"),
      boxColors: location("boxColors"),
      reach: location("reach"),
      owner: location("owner"),
      origin: location("origin"),
    },
    uploadedScene: null,
    atlas: null,
  };
};

/** El pintor, que se crea la primera vez. null: no hay WebGL 2. */
let renderer: GooeyRenderer | null | undefined;

const getRenderer = () => {
  // Si la GPU pierde el contexto (pasa en móviles), se crea otro.
  if (renderer?.gl.isContextLost()) renderer = undefined;
  // Solo la primera vez (undefined): sin WebGL 2 (null) no se vuelve a
  // intentar en cada dibujo, que sería un canvas nuevo en cada fotograma.
  if (renderer === undefined) renderer = createGooeyRenderer();
  return renderer;
};

/**
 * Si este navegador puede pintar el fondo líquido (WebGL 2 y el shader
 * compilado). Crea el pintor que se usará al pintar: no gasta otro contexto.
 */
export const canPaintGooey = () => getRenderer() !== null;

const isSameArray = (a: Float32Array, b: Float32Array) =>
  a.length === b.length && a.every((value, index) => value === b[index]);

const isSameRect = (a: PixelRect, b: PixelRect) =>
  a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height;

const isSameBoxRects = (
  a: readonly (PixelRect | null)[],
  b: readonly (PixelRect | null)[]
) =>
  a.length === b.length &&
  a.every((rect, index) => {
    const other = b[index];
    return rect === null || other === null
      ? rect === other
      : isSameRect(rect, other);
  });

/**
 * La misma escena que la anterior: lo mismo para cada texto del grupo, o lo
 * que se arrastra es otra cosa (o nada).
 */
const isSameScene = (a: GooeyScene | null, b: GooeyScene) =>
  a === b ||
  (a !== null &&
    a.reach === b.reach &&
    isSameBoxRects(a.boxRects, b.boxRects) &&
    isSameArray(a.corners, b.corners) &&
    isSameArray(a.boxInfo, b.boxInfo) &&
    isSameArray(a.boxColors, b.boxColors));

const uploadScene = ({ gl, uniforms }: GooeyRenderer, scene: GooeyScene) => {
  gl.texSubImage2D(
    gl.TEXTURE_2D,
    0,
    0,
    0,
    scene.cornerCount,
    2,
    gl.RGBA,
    gl.FLOAT,
    scene.corners
  );
  gl.uniform1i(uniforms.boxCount, scene.boxCount);
  gl.uniform4fv(uniforms.boxInfo, scene.boxInfo);
  gl.uniform4fv(uniforms.boxBounds, scene.boxBounds);
  gl.uniform4fv(uniforms.boxColors, scene.boxColors);
  gl.uniform1f(uniforms.reach, scene.reach);
};

/**
 * Agranda el canvas si no cabe `width` × `height` (nunca lo encoge).
 * Cambiar su tamaño borra lo que tenía.
 */
const fitCanvas = (
  { canvas }: GooeyRenderer,
  { width, height }: { width: number; height: number }
) => {
  const grown = (current: number, needed: number) =>
    current >= needed
      ? current
      : Math.ceil(needed / CANVAS_SIZE_STEP) * CANVAS_SIZE_STEP;
  const fittedWidth = grown(canvas.width, width);
  const fittedHeight = grown(canvas.height, height);
  if (fittedWidth !== canvas.width) canvas.width = fittedWidth;
  if (fittedHeight !== canvas.height) canvas.height = fittedHeight;
};

/**
 * Pinta la parte de la caja `owner` que cae en `tile` (píxeles del canvas
 * de destino) en `slot` del canvas de WebGL. La fila 0 de gl_FragCoord es
 * la de abajo.
 */
const renderTile = (
  { gl, canvas, uniforms }: GooeyRenderer,
  tile: PixelRect,
  slot: AtlasSlot,
  owner: number
) => {
  const bottom = canvas.height - slot.y - tile.height;
  gl.viewport(slot.x, bottom, tile.width, tile.height);
  gl.scissor(slot.x, bottom, tile.width, tile.height);
  gl.uniform1i(uniforms.owner, owner);
  gl.uniform2f(
    uniforms.origin,
    tile.x - slot.x,
    tile.y - slot.y + canvas.height
  );
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
};

/** Los trozos de `rect`, de `side` píxeles de lado como mucho. */
const tilesOf = (rect: PixelRect, side: number): PixelRect[] => {
  const tiles: PixelRect[] = [];
  for (let y = rect.y; y < rect.y + rect.height; y += side) {
    for (let x = rect.x; x < rect.x + rect.width; x += side) {
      tiles.push({
        x,
        y,
        width: Math.min(side, rect.x + rect.width - x),
        height: Math.min(side, rect.y + rect.height - y),
      });
    }
  }
  return tiles;
};

const copyTile = (
  target: CanvasRenderingContext2D,
  canvas: HTMLCanvasElement,
  tile: PixelRect,
  slot: AtlasSlot
) => {
  const { x, y, width, height } = tile;
  target.drawImage(canvas, slot.x, slot.y, width, height, x, y, width, height);
};

const CANVAS_CORNER: AtlasSlot = { x: 0, y: 0 };

/**
 * Sube los datos de `scene` al shader y, si caben juntas, pinta en el canvas
 * la parte de cada caja (`atlas`): los demás textos del grupo solo copiarán
 * la suya.
 */
const prepareScene = (renderer: GooeyRenderer, scene: GooeyScene) => {
  uploadScene(renderer, scene);
  renderer.uploadedScene = scene;
  const atlas = layoutAtlas(scene.boxRects, renderer.tileSide);
  renderer.atlas = atlas;
  if (!atlas) return;
  fitCanvas(renderer, atlas);
  scene.boxRects.forEach((rect, owner) => {
    const slot = atlas.slots[owner];
    if (rect && slot) renderTile(renderer, rect, slot, owner);
  });
};

/** Sin sitio para todas: pinta la parte de `owner` por trozos y los copia. */
const paintByTiles = (
  renderer: GooeyRenderer,
  target: CanvasRenderingContext2D,
  rect: PixelRect,
  owner: number
) => {
  for (const tile of tilesOf(rect, renderer.tileSide)) {
    fitCanvas(renderer, tile);
    renderTile(renderer, tile, CANVAS_CORNER, owner);
    copyTile(target, renderer.canvas, tile, CANVAS_CORNER);
  }
};

/**
 * Pinta en `target` la parte de la caja `owner` de `scene` (la caja y la
 * mitad de cada puente que sale de ella), en píxeles del canvas (sin su
 * transformación). Cada texto del grupo pinta la suya, a su altura en el
 * orden de capas. false si no se puede (no hay WebGL 2): las cajas se
 * tendrán que pintar de otra forma.
 *
 * Con la misma escena que la última (los demás textos del grupo, o al
 * redibujar la capa por otra cosa, como un GIF), solo se copia lo que ya
 * tiene el canvas.
 */
export const paintGooeyScene = (
  target: CanvasRenderingContext2D,
  scene: GooeyScene,
  owner: number
): boolean => {
  const renderer = getRenderer();
  if (!renderer) return false;
  const rect = scene.boxRects[owner];
  if (!rect) return true;
  if (!isSameScene(renderer.uploadedScene, scene)) {
    prepareScene(renderer, scene);
  }
  target.save();
  target.setTransform(1, 0, 0, 1, 0, 0);
  const slot = renderer.atlas?.slots[owner];
  if (slot) {
    copyTile(target, renderer.canvas, rect, slot);
  } else {
    paintByTiles(renderer, target, rect, owner);
  }
  target.restore();
  return true;
};
