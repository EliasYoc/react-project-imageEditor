import type { Size } from "../../model/types";
import { cleanContext, type DrawSharp } from "./blurCells";
import type { BlurGrid } from "./blurGrid";

/**
 * Copias de una imagen, cada una la mitad que la anterior: la 1 a la mitad, la
 * 2 a un cuarto… La 0 es la propia imagen.
 *
 * Sirven para desenfocarla con varias intensidades a la vez. Pintar la imagen
 * es lo más caro (el fondo, los trazos…): así se hace una vez, y cada
 * intensidad parte de la copia que ya tiene casi su tamaño.
 */
export interface ReducedCopies {
  /** Pinta la imagen a partir de la copia `level`, que se hace si falta. */
  drawFrom: (level: number) => DrawSharp;
  /** La imagen ha cambiado. */
  invalidate: () => void;
}

export const createReducedCopies = (
  { width, height }: Size,
  draw: DrawSharp
): ReducedCopies => {
  const copies: HTMLCanvasElement[] = [];
  /** Hasta qué copia están al día. */
  let lastFresh = 0;

  const drawFrom =
    (level: number): DrawSharp =>
    (ctx) => {
      if (level === 0) draw(ctx);
      else ctx.drawImage(copyAt(level), 0, 0, width, height);
    };

  const copyAt = (level: number) => {
    for (let next = lastFresh + 1; next <= level; next++) {
      const copy = (copies[next] ??= document.createElement("canvas"));
      const columns = Math.ceil(width / 2 ** next);
      const rows = Math.ceil(height / 2 ** next);
      const ctx = cleanContext(copy, columns, rows);
      ctx.scale(columns / width, rows / height);
      drawFrom(next - 1)(ctx);
      lastFresh = next;
    }
    return copies[level];
  };

  return {
    drawFrom,
    invalidate() {
      lastFresh = 0;
    },
  };
};

/**
 * La copia más pequeña que aún tiene tanto detalle como `grid`: de ella a la
 * cuadrícula se reduce menos de la mitad.
 */
export const levelForGrid = ({ cellWidth, cellHeight }: BlurGrid) =>
  Math.max(0, Math.floor(Math.log2(Math.min(cellWidth, cellHeight))));
