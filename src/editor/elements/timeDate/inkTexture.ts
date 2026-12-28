/*
 * La tinta gastada de Sello: el color del sello con huecos de ruido, como el
 * filtro del boceto (`feTurbulence` con `baseFrequency` 0,9 y la opacidad
 * `1,75 − 2,4 × ruido`). El ruido sale de una semilla fija: el sello se ve
 * igual en el lienzo, en la vista previa y en la imagen exportada.
 */

const TILE_SIZE = 128;
const SEED = 7;
/** Las dos octavas del ruido: [separación de la red en píxeles, peso]. */
const OCTAVES: [number, number][] = [
  [4, 0.65],
  [2, 0.35],
];
/** El ruido del boceto varía menos que el de una red de números al azar. */
const NOISE_CONTRAST = 0.8;

/** Números al azar repetibles (mulberry32). */
const seededRandom = (seed: number) => {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let value = Math.imul(state ^ (state >>> 15), 1 | state);
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
};

/** La curva suave entre dos puntos de la red. */
const smooth = (t: number) => t * t * (3 - 2 * t);

/** Ruido de valores, de 0 a 1, que se repite sin costuras cada `TILE_SIZE` píxeles. */
const createNoise = () => {
  const random = seededRandom(SEED);
  const noise = new Float32Array(TILE_SIZE * TILE_SIZE);
  for (const [spacing, weight] of OCTAVES) {
    const cells = TILE_SIZE / spacing;
    const lattice = Array.from({ length: cells * cells }, random);
    const at = (column: number, row: number) =>
      lattice[(row % cells) * cells + (column % cells)];
    for (let y = 0; y < TILE_SIZE; y++) {
      for (let x = 0; x < TILE_SIZE; x++) {
        const column = Math.floor(x / spacing);
        const row = Math.floor(y / spacing);
        const tx = smooth((x % spacing) / spacing);
        const ty = smooth((y % spacing) / spacing);
        const top = at(column, row) * (1 - tx) + at(column + 1, row) * tx;
        const bottom =
          at(column, row + 1) * (1 - tx) + at(column + 1, row + 1) * tx;
        noise[y * TILE_SIZE + x] += (top * (1 - ty) + bottom * ty) * weight;
      }
    }
  }
  return noise;
};

let noise: Float32Array | null = null;
const tiles = new Map<string, HTMLCanvasElement>();

/** El cuadro de tinta de `color` (`#rrggbb`), creado una vez por color y refuerzo. */
const inkTile = (color: string, extraOpacity: number) => {
  const key = `${color} ${extraOpacity}`;
  const cached = tiles.get(key);
  if (cached) return cached;
  noise ??= createNoise();
  const tile = document.createElement("canvas");
  tile.width = tile.height = TILE_SIZE;
  const tileContext = tile.getContext("2d");
  if (!tileContext) throw new Error("Sin canvas 2D para la tinta del sello");
  const image = tileContext.createImageData(TILE_SIZE, TILE_SIZE);
  const [red, green, blue] = [1, 3, 5].map((start) =>
    parseInt(color.slice(start, start + 2), 16)
  );
  noise.forEach((value, index) => {
    const contrasted = 0.5 + (value - 0.5) * NOISE_CONTRAST;
    const worn = Math.max(0, 1.75 - 2.4 * contrasted);
    const alpha = Math.min(1, worn + extraOpacity);
    image.data.set([red, green, blue, Math.round(alpha * 255)], index * 4);
  });
  tileContext.putImageData(image, 0, 0);
  tiles.set(key, tile);
  return tile;
};

/**
 * El relleno de tinta de `color` para `ctx`, con cada píxel del ruido de
 * `pixelSize` unidades del dibujo que tenga `ctx` al pintar. Con
 * `extraOpacity`, los huecos se notan menos (letras finas).
 */
export const inkPattern = (
  ctx: CanvasRenderingContext2D,
  color: string,
  pixelSize: number,
  extraOpacity = 0
) => {
  const pattern = ctx.createPattern(inkTile(color, extraOpacity), "repeat");
  if (!pattern) return color;
  pattern.setTransform(new DOMMatrix().scale(pixelSize));
  return pattern;
};
