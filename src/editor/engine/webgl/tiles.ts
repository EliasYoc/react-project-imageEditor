import type { AnyWebGl } from "./program";

/** Un rectángulo de píxeles enteros del canvas. */
export interface PixelRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * El canvas y las texturas crecen de este en este: no hace falta crearlos de
 * nuevo en cada paso de un arrastre.
 */
const SIZE_STEP = 256;

/**
 * Lado mayor de lo que esta GPU puede pintar de una vez (textura, canvas y
 * viewport), sin pasar de `maxSide`. Lo que sea más grande (al exportar a
 * mucha resolución) se pinta por trozos: así la memoria no crece con la
 * salida.
 */
export const readTileSide = (gl: AnyWebGl, maxSide: number) => {
  const [viewportWidth, viewportHeight] = gl.getParameter(
    gl.MAX_VIEWPORT_DIMS
  ) as Int32Array;
  return Math.min(
    maxSide,
    gl.getParameter(gl.MAX_TEXTURE_SIZE) as number,
    gl.getParameter(gl.MAX_RENDERBUFFER_SIZE) as number,
    viewportWidth,
    viewportHeight
  );
};

/** Los trozos de `rect`, de `side` píxeles de lado como mucho. */
export const splitIntoTiles = (rect: PixelRect, side: number): PixelRect[] => {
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

/**
 * `current` si ya cabe `needed`; si no, `needed` redondeado hacia arriba a
 * `SIZE_STEP` (sin pasar de `limit`).
 */
export const grownSide = (current: number, needed: number, limit: number) =>
  current >= needed
    ? current
    : Math.max(
        needed,
        Math.min(limit, Math.ceil(needed / SIZE_STEP) * SIZE_STEP)
      );

/**
 * Agranda `canvas` si no cabe `width` × `height` (cada lado, hasta `limit`).
 * Con `canShrink`, también lo encoge, a lo justo redondeado a `SIZE_STEP`.
 * Cambiar su tamaño borra lo que tenía.
 */
export const fitCanvas = (
  canvas: HTMLCanvasElement,
  { width, height }: { width: number; height: number },
  limit: number,
  canShrink = false
) => {
  const fittedWidth = grownSide(canShrink ? 0 : canvas.width, width, limit);
  const fittedHeight = grownSide(canShrink ? 0 : canvas.height, height, limit);
  if (fittedWidth !== canvas.width) canvas.width = fittedWidth;
  if (fittedHeight !== canvas.height) canvas.height = fittedHeight;
};
