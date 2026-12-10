import type { PixelRect } from "./gooeyGeometry";

/** Dónde va un trozo en el canvas de WebGL (arriba a la izquierda, en píxeles). */
export interface AtlasSlot {
  x: number;
  y: number;
}

/** Los trozos de todas las cajas de una escena, juntos en el canvas de WebGL. */
export interface AtlasLayout {
  /** Por caja, dónde va su trozo; null si la caja no pinta nada (fuera del canvas). */
  slots: (AtlasSlot | null)[];
  /** Lo que ocupan todos. */
  width: number;
  height: number;
}

/**
 * Coloca los trozos de las cajas (`rects`, uno por caja) en filas, de
 * izquierda a derecha, en un cuadrado de `side` píxeles de lado como mucho.
 * Así se pintan todos una vez por escena, y cada texto solo copia el suyo
 * mientras la escena no cambie.
 *
 * null si no caben: entonces cada trozo se pinta cuando se copia.
 */
export const layoutAtlas = (
  rects: readonly (PixelRect | null)[],
  side: number
): AtlasLayout | null => {
  let x = 0;
  let y = 0;
  let rowHeight = 0;
  let width = 0;
  const slots: (AtlasSlot | null)[] = [];
  for (const rect of rects) {
    if (!rect) {
      slots.push(null);
      continue;
    }
    if (rect.width > side) return null;
    // No cabe en esta fila: empieza otra debajo.
    if (x + rect.width > side) {
      y += rowHeight;
      x = 0;
      rowHeight = 0;
    }
    slots.push({ x, y });
    x += rect.width;
    rowHeight = Math.max(rowHeight, rect.height);
    width = Math.max(width, x);
  }
  const height = y + rowHeight;
  return height > side ? null : { slots, width, height };
};
