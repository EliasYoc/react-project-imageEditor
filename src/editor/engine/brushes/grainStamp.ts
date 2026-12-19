import type { Rgba } from "../../model/types";
import type { Dab } from "./dabEngine";
import type { GrainRowReader, ScaleTranslate } from "./paperGrain";

/** Lado de las teselas en que se pinta un trazo de grano, en píxeles del destino. */
export const TILE_SIZE = 256;

/**
 * Radio mínimo de un sello, en píxeles del destino: con menos, un sello
 * podría no tocar el centro de ningún píxel y la línea saldría cortada.
 */
const MIN_RADIUS = 0.75;

/** Pasos de la tabla de la caída del borde del sello. */
const FALLOFF_STEPS = 1024;

/** Un sello en píxeles del destino: centro, radio e intensidad (0–1). */
export interface DeviceDab {
  x: number;
  y: number;
  radius: number;
  intensity: number;
}

/** Rectángulo en píxeles enteros. */
export interface PixelRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Tamaño del destino (el canvas): fuera no se pinta. */
export interface Bounds {
  width: number;
  height: number;
}

/**
 * Caída de la intensidad del centro al borde del sello, indexada por
 * (distancia / radio)² (así no hace falta una raíz por píxel): plena hasta
 * `hardness` del radio y después, en curva de coseno, hasta 0 en el borde.
 */
export const createFalloff = (hardness: number) =>
  Float32Array.from({ length: FALLOFF_STEPS + 1 }, (_, step) => {
    const distance = Math.sqrt(step / FALLOFF_STEPS);
    if (distance <= hardness) return 1;
    const u = (distance - hardness) / (1 - hardness);
    return 0.5 * (1 + Math.cos(Math.PI * u));
  });

/** Los sellos (en el documento) en píxeles del destino. */
export const toDeviceDabs = (
  dabs: readonly Dab[],
  { a, d, e, f }: ScaleTranslate
): DeviceDab[] => {
  const scale = Math.sqrt(Math.abs(a * d));
  return dabs.map((dab) => ({
    x: a * dab.x + e,
    y: d * dab.y + f,
    radius: Math.max(MIN_RADIUS, (dab.size / 2) * scale),
    intensity: Math.min(1, dab.alpha),
  }));
};

/** Clave de la tesela (columna, fila) en un `Map`. */
export const tileKey = (column: number, row: number) => row * 65536 + column;

/** La parte del sello dentro del destino, en píxeles enteros (null si no hay). */
const dabBox = (dab: DeviceDab, bounds: Bounds) => {
  const left = Math.max(0, Math.floor(dab.x - dab.radius));
  const top = Math.max(0, Math.floor(dab.y - dab.radius));
  const right = Math.min(bounds.width, Math.ceil(dab.x + dab.radius));
  const bottom = Math.min(bounds.height, Math.ceil(dab.y + dab.radius));
  return left < right && top < bottom ? { left, top, right, bottom } : null;
};

/** Llama a `visit` con cada tesela (columna, fila) que toca el sello dentro de `bounds`. */
export const forEachTile = (
  dab: DeviceDab,
  bounds: Bounds,
  visit: (column: number, row: number) => void
) => {
  const box = dabBox(dab, bounds);
  if (!box) return;
  const lastRow = Math.floor((box.bottom - 1) / TILE_SIZE);
  const lastColumn = Math.floor((box.right - 1) / TILE_SIZE);
  for (let row = Math.floor(box.top / TILE_SIZE); row <= lastRow; row++) {
    for (
      let column = Math.floor(box.left / TILE_SIZE);
      column <= lastColumn;
      column++
    ) {
      visit(column, row);
    }
  }
};

/**
 * Estampa `dab` en la tesela (column, row) de `intensity` (un byte por
 * píxel): cada píxel se queda con la intensidad MÁXIMA entre la que tenía y
 * la del sello. Por eso no importa el orden ni cuántas veces pase el trazo
 * por un píxel: pintado en vivo, por partes, queda igual que de una vez.
 *
 * Devuelve la parte de la tesela que pudo cambiar (null si ninguna).
 */
export const stampInTile = (
  intensity: Uint8Array,
  column: number,
  row: number,
  dab: DeviceDab,
  falloff: Float32Array,
  bounds: Bounds
): PixelRect | null => {
  const box = dabBox(dab, bounds);
  if (!box) return null;
  const originX = column * TILE_SIZE;
  const originY = row * TILE_SIZE;
  const left = Math.max(originX, box.left);
  const top = Math.max(originY, box.top);
  const right = Math.min(originX + TILE_SIZE, box.right);
  const bottom = Math.min(originY + TILE_SIZE, box.bottom);
  if (left >= right || top >= bottom) return null;

  const radiusSquared = dab.radius * dab.radius;
  const toStep = FALLOFF_STEPS / radiusSquared;
  const peak = dab.intensity * 255;
  // Es el bucle más caro del pincel: cada fila recorre solo los píxeles cuyo
  // centro cae dentro del círculo, y `| 0` redondea sin llamar a Math.
  for (let y = top; y < bottom; y++) {
    const dy = y + 0.5 - dab.y;
    const dySquared = dy * dy;
    const halfWidth = Math.sqrt(Math.max(0, radiusSquared - dySquared));
    const from = Math.max(left, Math.floor(dab.x - halfWidth - 0.5) + 1);
    const to = Math.min(right, Math.ceil(dab.x + halfWidth - 0.5));
    const rowStart = (y - originY) * TILE_SIZE - originX;
    for (let x = from; x < to; x++) {
      const dx = x + 0.5 - dab.x;
      const step = ((dx * dx + dySquared) * toStep) | 0;
      const value = (peak * falloff[step] + 0.5) | 0;
      const index = rowStart + x;
      if (value > intensity[index]) intensity[index] = value;
    }
  }
  return {
    x: left - originX,
    y: top - originY,
    width: right - left,
    height: bottom - top,
  };
};

/** El rectángulo que contiene a los dos (`a` puede ser null: vacío). */
export const unionRect = (a: PixelRect | null, b: PixelRect): PixelRect => {
  if (!a) return b;
  const x = Math.min(a.x, b.x);
  const y = Math.min(a.y, b.y);
  return {
    x,
    y,
    width: Math.max(a.x + a.width, b.x + b.width) - x,
    height: Math.max(a.y + a.height, b.y + b.height) - y,
  };
};

/** Fila de grano que se lee en cada fila de píxeles (una tesela de ancho como mucho). */
const grainRow = new Uint8Array(TILE_SIZE);

/**
 * Pasa a color la parte `rect` de la tesela (column, row): escribe en
 * `pixels` (RGBA, del tamaño de la tesela) el color del trazo con la
 * opacidad que deja en cada píxel según su intensidad y el papel
 * (`coverage`, ver `grainCoverage.ts`). Escribe también los píxeles sin
 * trazo, con opacidad 0: `pixels` se reutiliza y puede tener restos.
 */
export const fillTilePixels = (
  pixels: Uint8ClampedArray,
  intensity: Uint8Array,
  column: number,
  row: number,
  rect: PixelRect,
  { r, g, b }: Rgba,
  coverage: Uint8Array,
  readGrain: GrainRowReader
) => {
  for (let y = rect.y; y < rect.y + rect.height; y++) {
    readGrain(
      row * TILE_SIZE + y,
      column * TILE_SIZE + rect.x,
      rect.width,
      grainRow
    );
    let index = y * TILE_SIZE + rect.x;
    for (let i = 0; i < rect.width; i++, index++) {
      const level = intensity[index];
      const offset = index * 4;
      pixels[offset] = r;
      pixels[offset + 1] = g;
      pixels[offset + 2] = b;
      pixels[offset + 3] = level ? coverage[(level << 8) | grainRow[i]] : 0;
    }
  }
};
