import type { Point, Size } from "../../model/types";
import type { PixelRect } from "../webgl/tiles";

/** El rectángulo que cubre los dos (null = nada). */
export const unionRect = (
  a: PixelRect | null,
  b: PixelRect | null
): PixelRect | null => {
  if (!a || !b) return a ?? b;
  const x = Math.min(a.x, b.x);
  const y = Math.min(a.y, b.y);
  return {
    x,
    y,
    width: Math.max(a.x + a.width, b.x + b.width) - x,
    height: Math.max(a.y + a.height, b.y + b.height) - y,
  };
};

export const overlaps = (a: PixelRect, b: PixelRect) =>
  a.x < b.x + b.width &&
  b.x < a.x + a.width &&
  a.y < b.y + b.height &&
  b.y < a.y + a.height;

/**
 * El rectángulo de un canvas que ocupa lo que se pinta en `points`, cada uno
 * con `reachOf` píxeles a su alrededor. null si queda entero fuera.
 */
export const rectAround = <T extends Point>(
  points: readonly T[],
  canvas: Size,
  reachOf: (point: T) => number = () => 0
): PixelRect | null => {
  let left = Infinity;
  let top = Infinity;
  let right = -Infinity;
  let bottom = -Infinity;
  for (const point of points) {
    // Un píxel de margen por el suavizado de los bordes.
    const reach = reachOf(point) + 1;
    left = Math.min(left, point.x - reach);
    top = Math.min(top, point.y - reach);
    right = Math.max(right, point.x + reach);
    bottom = Math.max(bottom, point.y + reach);
  }
  const x = Math.max(0, Math.floor(left));
  const y = Math.max(0, Math.floor(top));
  const width = Math.min(canvas.width, Math.ceil(right)) - x;
  const height = Math.min(canvas.height, Math.ceil(bottom)) - y;
  return width > 0 && height > 0 ? { x, y, width, height } : null;
};
