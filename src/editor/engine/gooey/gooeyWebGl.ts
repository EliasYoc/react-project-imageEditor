import { layoutAtlas, type AtlasLayout, type AtlasSlot } from "./gooeyAtlas";
import {
  MAX_GOOEY_CORNERS,
  type GooeyScene,
  type PixelRect,
} from "./gooeyGeometry";
import {
  MASK_FRAGMENT_SHADER,
  SHADE_FRAGMENT_SHADER,
  VERTEX_SHADER,
} from "./shader";

/**
 * Lado mayor de lo que se calcula o se recorta de una vez. Un grupo más
 * grande (al exportar a mucha resolución) se pinta por trozos: así la memoria
 * no crece con la salida.
 */
const MAX_TILE_SIDE = 2048;

/**
 * El canvas y las texturas crecen de este en este: no hace falta crearlos de
 * nuevo en cada paso de un arrastre.
 */
const SIZE_STEP = 256;

/** Las unidades de textura: las esquinas (del cálculo) y lo calculado (del recorte). */
const CORNERS_UNIT = 0;
const SHADED_COLORS_UNIT = 1;
const SHADED_OWNERS_UNIT = 2;

type ShadeUniform =
  "boxCount" | "boxInfo" | "boxBounds" | "boxColors" | "boxReaches" | "origin";

type MaskUniform = "owner" | "texelOrigin";

interface Program<Uniform extends string> {
  program: WebGLProgram;
  uniforms: Record<Uniform, WebGLUniformLocation | null>;
}

/** Donde se guarda el cálculo de una zona: el color de cada píxel y su caja más cercana. */
interface ShadeTarget {
  framebuffer: WebGLFramebuffer;
  colors: WebGLTexture;
  owners: WebGLTexture;
  /** El tamaño de las texturas (nunca encogen). */
  width: number;
  height: number;
}

interface GooeyRenderer {
  canvas: HTMLCanvasElement;
  gl: WebGL2RenderingContext;
  /** Lado mayor que pueden tener los trozos en esta GPU. */
  tileSide: number;
  shade: Program<ShadeUniform>;
  mask: Program<MaskUniform>;
  shaded: ShadeTarget;
  /** La escena cuyos datos tiene el cálculo. */
  uploadedScene: GooeyScene | null;
  /**
   * La zona del canvas de destino que tienen calculada las texturas de
   * `shaded`, de `uploadedScene`. null si ninguna.
   */
  shadedRegion: PixelRect | null;
  /**
   * Dónde están en el canvas las partes de cada caja de `uploadedScene`, ya
   * recortadas. null si no caben juntas: cada una se recorta al copiarla.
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

const linkProgram = (gl: WebGL2RenderingContext, fragmentSource: string) => {
  const vertex = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
  const fragment = compileShader(gl, gl.FRAGMENT_SHADER, fragmentSource);
  const program = gl.createProgram();
  if (!vertex || !fragment || !program) return null;
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  if (gl.getProgramParameter(program, gl.LINK_STATUS)) return program;
  console.error(gl.getProgramInfoLog(program));
  return null;
};

const createShadeProgram = (
  gl: WebGL2RenderingContext
): Program<ShadeUniform> | null => {
  const program = linkProgram(gl, SHADE_FRAGMENT_SHADER);
  if (!program) return null;
  const location = (name: string) => gl.getUniformLocation(program, name);
  gl.useProgram(program);
  gl.uniform1i(location("corners"), CORNERS_UNIT);
  return {
    program,
    uniforms: {
      boxCount: location("boxCount"),
      boxInfo: location("boxInfo"),
      boxBounds: location("boxBounds"),
      boxColors: location("boxColors"),
      boxReaches: location("boxReaches"),
      origin: location("origin"),
    },
  };
};

const createMaskProgram = (
  gl: WebGL2RenderingContext
): Program<MaskUniform> | null => {
  const program = linkProgram(gl, MASK_FRAGMENT_SHADER);
  if (!program) return null;
  const location = (name: string) => gl.getUniformLocation(program, name);
  gl.useProgram(program);
  gl.uniform1i(location("shadedColors"), SHADED_COLORS_UNIT);
  gl.uniform1i(location("shadedOwners"), SHADED_OWNERS_UNIT);
  return {
    program,
    uniforms: {
      owner: location("owner"),
      texelOrigin: location("texelOrigin"),
    },
  };
};

/** Un solo triángulo que cubre todo lo que se pinta (más barato que dos). */
const bindFullScreenTriangle = (gl: WebGL2RenderingContext) => {
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 3, -1, -1, 3]),
    gl.STATIC_DRAW
  );
  // `layout(location = 0)` en el vertex shader de los dos programas.
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
};

/**
 * Una textura sin filtrar, que se queda en su unidad. Sin filtro también por
 * la de enteros: con el filtro de serie (con mipmaps) no se podría leer.
 */
const createTexture = (gl: WebGL2RenderingContext, unit: number) => {
  const texture = gl.createTexture();
  gl.activeTexture(gl.TEXTURE0 + unit);
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return texture;
};

/** La textura de las esquinas: dos filas de texels RGBA de 32 bits. */
const createCornersTexture = (gl: WebGL2RenderingContext) => {
  createTexture(gl, CORNERS_UNIT);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, MAX_GOOEY_CORNERS, 2);
};

/**
 * Las dos texturas donde se guarda el cálculo, en el mismo framebuffer: el
 * color (RGBA de 8 bits, como el canvas) y la caja más cercana (un entero).
 * Se reservan al usarlas (`fitShadeTarget`).
 */
const createShadeTarget = (gl: WebGL2RenderingContext): ShadeTarget => {
  const colors = createTexture(gl, SHADED_COLORS_UNIT);
  const owners = createTexture(gl, SHADED_OWNERS_UNIT);
  const framebuffer = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
  gl.framebufferTexture2D(
    gl.FRAMEBUFFER,
    gl.COLOR_ATTACHMENT0,
    gl.TEXTURE_2D,
    colors,
    0
  );
  gl.framebufferTexture2D(
    gl.FRAMEBUFFER,
    gl.COLOR_ATTACHMENT1,
    gl.TEXTURE_2D,
    owners,
    0
  );
  gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  return { framebuffer, colors, owners, width: 0, height: 0 };
};

const readTileSide = (gl: WebGL2RenderingContext) => {
  const [viewportWidth, viewportHeight] = gl.getParameter(
    gl.MAX_VIEWPORT_DIMS
  ) as Int32Array;
  return Math.min(
    MAX_TILE_SIDE,
    gl.getParameter(gl.MAX_TEXTURE_SIZE) as number,
    gl.getParameter(gl.MAX_RENDERBUFFER_SIZE) as number,
    viewportWidth,
    viewportHeight
  );
};

/** Crea el canvas, el contexto, los programas y las texturas; null si no hay WebGL 2. */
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
    // Para volver a copiar las partes de la última escena sin recortarlas otra vez.
    preserveDrawingBuffer: true,
  });
  if (!gl) return null;
  const shade = createShadeProgram(gl);
  const mask = createMaskProgram(gl);
  if (!shade || !mask) return null;
  bindFullScreenTriangle(gl);
  createCornersTexture(gl);
  const shaded = createShadeTarget(gl);
  gl.enable(gl.SCISSOR_TEST);
  return {
    canvas,
    gl,
    tileSide: readTileSide(gl),
    shade,
    mask,
    shaded,
    uploadedScene: null,
    shadedRegion: null,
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
 * Si este navegador puede pintar el fondo líquido (WebGL 2 y los shaders
 * compilados). Crea el pintor que se usará al pintar: no gasta otro contexto.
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
    a.resolution === b.resolution &&
    isSameBoxRects(a.boxRects, b.boxRects) &&
    isSameArray(a.boxReaches, b.boxReaches) &&
    isSameArray(a.corners, b.corners) &&
    isSameArray(a.boxInfo, b.boxInfo) &&
    isSameArray(a.boxColors, b.boxColors));

const uploadScene = (
  { gl, shade: { program, uniforms } }: GooeyRenderer,
  scene: GooeyScene
) => {
  gl.activeTexture(gl.TEXTURE0 + CORNERS_UNIT);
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
  gl.useProgram(program);
  gl.uniform1i(uniforms.boxCount, scene.boxCount);
  gl.uniform4fv(uniforms.boxInfo, scene.boxInfo);
  gl.uniform4fv(uniforms.boxBounds, scene.boxBounds);
  gl.uniform4fv(uniforms.boxColors, scene.boxColors);
  gl.uniform1fv(uniforms.boxReaches, scene.boxReaches);
};

/** `current` si ya cabe `needed`; si no, `needed` redondeado hacia arriba a `SIZE_STEP` (sin pasar de `limit`). */
const grownSide = (current: number, needed: number, limit: number) =>
  current >= needed
    ? current
    : Math.max(
        needed,
        Math.min(limit, Math.ceil(needed / SIZE_STEP) * SIZE_STEP)
      );

/**
 * Agranda el canvas si no cabe `width` × `height`. Con `canShrink`, también
 * lo encoge, a lo justo redondeado a `SIZE_STEP`. Cambiar su tamaño borra lo
 * que tenía.
 */
const fitCanvas = (
  { canvas, tileSide }: GooeyRenderer,
  { width, height }: { width: number; height: number },
  canShrink = false
) => {
  const fittedWidth = grownSide(canShrink ? 0 : canvas.width, width, tileSide);
  const fittedHeight = grownSide(
    canShrink ? 0 : canvas.height,
    height,
    tileSide
  );
  if (fittedWidth !== canvas.width) canvas.width = fittedWidth;
  if (fittedHeight !== canvas.height) canvas.height = fittedHeight;
};

/** Agranda las texturas del cálculo si no cabe `width` × `height` (nunca las encoge). */
const fitShadeTarget = (
  { gl, shaded, tileSide }: GooeyRenderer,
  { width, height }: { width: number; height: number }
) => {
  const fittedWidth = grownSide(shaded.width, width, tileSide);
  const fittedHeight = grownSide(shaded.height, height, tileSide);
  if (fittedWidth === shaded.width && fittedHeight === shaded.height) return;
  gl.activeTexture(gl.TEXTURE0 + SHADED_COLORS_UNIT);
  gl.texImage2D(
    gl.TEXTURE_2D,
    0,
    gl.RGBA8,
    fittedWidth,
    fittedHeight,
    0,
    gl.RGBA,
    gl.UNSIGNED_BYTE,
    null
  );
  gl.activeTexture(gl.TEXTURE0 + SHADED_OWNERS_UNIT);
  gl.texImage2D(
    gl.TEXTURE_2D,
    0,
    gl.R8UI,
    fittedWidth,
    fittedHeight,
    0,
    gl.RED_INTEGER,
    gl.UNSIGNED_BYTE,
    null
  );
  shaded.width = fittedWidth;
  shaded.height = fittedHeight;
};

/**
 * Calcula `region` (píxeles del canvas de destino) en las texturas del
 * cálculo, con su fila de arriba en la 0. Devuelve `region`.
 */
const shadeRegion = (renderer: GooeyRenderer, region: PixelRect) => {
  const { gl, shade, shaded } = renderer;
  fitShadeTarget(renderer, region);
  gl.bindFramebuffer(gl.FRAMEBUFFER, shaded.framebuffer);
  gl.useProgram(shade.program);
  gl.viewport(0, 0, region.width, region.height);
  gl.scissor(0, 0, region.width, region.height);
  gl.uniform2f(shade.uniforms.origin, region.x, region.y);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  renderer.shadedRegion = region;
  return region;
};

/**
 * Recorta la parte de la caja `owner` que cae en `rect` (píxeles del canvas
 * de destino, dentro de `region`, la zona calculada) y la pone en `slot` del
 * canvas de WebGL. La fila 0 de gl_FragCoord es la de abajo.
 */
const maskRect = (
  { gl, canvas, mask }: GooeyRenderer,
  region: PixelRect,
  rect: PixelRect,
  slot: AtlasSlot,
  owner: number
) => {
  const bottom = canvas.height - slot.y - rect.height;
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.useProgram(mask.program);
  gl.viewport(slot.x, bottom, rect.width, rect.height);
  gl.scissor(slot.x, bottom, rect.width, rect.height);
  gl.uniform1ui(mask.uniforms.owner, owner + 1);
  gl.uniform2i(
    mask.uniforms.texelOrigin,
    rect.x - region.x - slot.x,
    rect.y - region.y + canvas.height - 1 - slot.y
  );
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

/** El rectángulo que contiene a todos (los null no cuentan); null si no hay ninguno. */
const unionOf = (rects: readonly (PixelRect | null)[]): PixelRect | null => {
  const present = rects.filter((rect): rect is PixelRect => rect !== null);
  if (present.length === 0) return null;
  const left = Math.min(...present.map((rect) => rect.x));
  const top = Math.min(...present.map((rect) => rect.y));
  const right = Math.max(...present.map((rect) => rect.x + rect.width));
  const bottom = Math.max(...present.map((rect) => rect.y + rect.height));
  return { x: left, y: top, width: right - left, height: bottom - top };
};

const contains = (outer: PixelRect, inner: PixelRect) =>
  inner.x >= outer.x &&
  inner.y >= outer.y &&
  inner.x + inner.width <= outer.x + outer.width &&
  inner.y + inner.height <= outer.y + outer.height;

/**
 * Copia en `target` el trozo `tile` (píxeles de la escena), que está en
 * `slot` del canvas de WebGL. Con menos resolución que el canvas, lo estira:
 * cada píxel de la escena ocupa un cuadrado entero de píxeles del canvas.
 */
const copyTile = (
  target: CanvasRenderingContext2D,
  canvas: HTMLCanvasElement,
  tile: PixelRect,
  slot: AtlasSlot,
  resolution: number
) => {
  const { x, y, width, height } = tile;
  const stretch = 1 / resolution;
  target.drawImage(
    canvas,
    slot.x,
    slot.y,
    width,
    height,
    x * stretch,
    y * stretch,
    width * stretch,
    height * stretch
  );
};

const CANVAS_CORNER: AtlasSlot = { x: 0, y: 0 };

/**
 * La zona calculada que contiene `rect`: la que ya tienen las texturas o, si
 * no lo contiene, `rect`, que se calcula ahora (no puede pasar de su lado).
 */
const shadedRegionFor = (renderer: GooeyRenderer, rect: PixelRect) => {
  const { shadedRegion } = renderer;
  return shadedRegion && contains(shadedRegion, rect)
    ? shadedRegion
    : shadeRegion(renderer, rect);
};

/**
 * Sube los datos de `scene` y, si su zona cabe en las texturas, la calcula
 * entera, una vez para todos los textos del grupo. Si además las partes de
 * todas las cajas caben juntas en el canvas (`atlas`), las recorta ya: los
 * textos solo copiarán la suya.
 *
 * Con la zona más grande que las texturas (textos lejos entre sí en una
 * pantalla de muchos píxeles), cada parte se calcula por separado; aun así,
 * si caben en el atlas, una sola vez por escena, no en cada dibujo.
 *
 * Al cambiar de resolución, el canvas se ajusta al atlas también si sobra:
 * en algunos móviles, copiar de él pasa por la CPU todos sus píxeles, y a
 * menos resolución (durante un gesto) debe costar menos.
 */
const prepareScene = (renderer: GooeyRenderer, scene: GooeyScene) => {
  const isNewResolution =
    renderer.uploadedScene?.resolution !== scene.resolution;
  uploadScene(renderer, scene);
  renderer.uploadedScene = scene;
  renderer.shadedRegion = null;
  renderer.atlas = null;
  const { tileSide } = renderer;
  const region = unionOf(scene.boxRects);
  if (region && region.width <= tileSide && region.height <= tileSide) {
    shadeRegion(renderer, region);
  }
  const atlas = layoutAtlas(scene.boxRects, tileSide);
  if (!atlas) return;
  fitCanvas(renderer, atlas, isNewResolution);
  scene.boxRects.forEach((rect, owner) => {
    const slot = atlas.slots[owner];
    if (!rect || !slot) return;
    maskRect(renderer, shadedRegionFor(renderer, rect), rect, slot, owner);
  });
  renderer.atlas = atlas;
};

/**
 * Sin sitio en el atlas: recorta la parte de `owner` por trozos y los copia.
 * Lo que no esté ya calculado (una zona más grande que las texturas) se
 * calcula trozo a trozo.
 */
const paintByTiles = (
  renderer: GooeyRenderer,
  target: CanvasRenderingContext2D,
  rect: PixelRect,
  owner: number,
  resolution: number
) => {
  for (const tile of tilesOf(rect, renderer.tileSide)) {
    const region = shadedRegionFor(renderer, tile);
    fitCanvas(renderer, tile);
    maskRect(renderer, region, tile, CANVAS_CORNER, owner);
    copyTile(target, renderer.canvas, tile, CANVAS_CORNER, resolution);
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
 * redibujar la capa por otra cosa, como un GIF), no se calcula otra vez.
 *
 * Una escena de menos resolución se estira sin suavizar: suavizada, cada
 * parte se desvanecería en su borde con las de los demás textos (que se
 * pintan por separado), y entre ellas se vería una línea más clara.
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
  target.imageSmoothingEnabled = false;
  const slot = renderer.atlas?.slots[owner];
  if (slot) {
    copyTile(target, renderer.canvas, rect, slot, scene.resolution);
  } else {
    paintByTiles(renderer, target, rect, owner, scene.resolution);
  }
  target.restore();
  return true;
};
