import type { Size } from "../../model/types";
import type { PixelRect } from "../webgl/tiles";

/**
 * Lo que desenfoca la intensidad máxima, respecto al lado corto del
 * documento. Al ser una proporción, se ve igual en el lienzo que en la imagen
 * exportada, que puede ser más grande.
 */
const MAX_SIGMA_RATIO = 0.05;

/**
 * La desviación típica (sigma) del desenfoque, en celdas de la copia reducida.
 * Con menos, al ampliarla se notarían las celdas; con más, se mezclarían más
 * píxeles para el mismo resultado.
 */
const SIGMA_IN_CELLS = 2;

/** Hasta dónde llega el desenfoque de un punto, en sigmas. */
const REACH_IN_SIGMAS = 2.5;

/**
 * La copia reducida del documento en la que se desenfoca. Un desenfoque no
 * tiene detalle fino: calculado en pequeño y ampliado se ve igual, y cuesta
 * casi lo mismo con cualquier intensidad. Cada píxel de la copia es una celda
 * del documento.
 */
export interface BlurGrid {
  columns: number;
  rows: number;
  /** Lo que mide una celda, en píxeles del documento. */
  cellWidth: number;
  cellHeight: number;
  /** El desenfoque, en celdas. */
  sigma: number;
  /** Cuántas celdas de alrededor cambian una celda. */
  reach: number;
}

/** La copia reducida de un documento de `size` con la intensidad `amount` (de 0 a 1). */
export const blurGrid = (size: Size, amount: number): BlurGrid => {
  const sigma =
    Math.max(0, amount) * MAX_SIGMA_RATIO * Math.min(size.width, size.height);
  const cell = Math.max(1, sigma / SIGMA_IN_CELLS);
  const columns = Math.max(1, Math.round(size.width / cell));
  const rows = Math.max(1, Math.round(size.height / cell));
  return {
    columns,
    rows,
    cellWidth: size.width / columns,
    cellHeight: size.height / rows,
    sigma: sigma / cell,
    reach: Math.ceil((sigma / cell) * REACH_IN_SIGMAS),
  };
};

/** Todas las celdas del documento. */
export const allCells = ({ columns, rows }: BlurGrid): PixelRect => ({
  x: 0,
  y: 0,
  width: columns,
  height: rows,
});

/**
 * Las celdas que hacen falta para desenfocar `rect` (en píxeles del
 * documento): las que toca y las de alrededor que se mezclan con ellas. Son
 * celdas enteras del documento, así que el desenfoque no tiembla al arrastrar
 * la caja. null: está fuera del documento.
 */
export const cellsAround = (
  rect: PixelRect,
  { columns, rows, cellWidth, cellHeight, reach }: BlurGrid
): PixelRect | null => {
  const left = Math.max(0, Math.floor(rect.x / cellWidth) - reach);
  const top = Math.max(0, Math.floor(rect.y / cellHeight) - reach);
  const right = Math.min(
    columns,
    Math.ceil((rect.x + rect.width) / cellWidth) + reach
  );
  const bottom = Math.min(
    rows,
    Math.ceil((rect.y + rect.height) / cellHeight) + reach
  );
  if (right <= left || bottom <= top) return null;
  return { x: left, y: top, width: right - left, height: bottom - top };
};

/** Una copia desplazada `offset` celdas a cada lado, y con qué opacidad se pone encima. */
export interface KernelStep {
  offset: number;
  /** La de la copia de un lado y la del otro, que va después. */
  alphas: [number, number];
}

/**
 * El desenfoque gaussiano, como copias desplazadas de la imagen que se ponen
 * una sobre otra encima de la original. Cada una lleva la opacidad que la deja
 * con su peso en la media.
 *
 * Se empieza por el centro: así, en los bordes, donde a una copia desplazada
 * le falta imagen, queda la media de las demás y no un hueco transparente.
 * Cada copia va entre dos celdas y el navegador las mezcla al dibujarla: la
 * mitad de copias.
 */
export const kernelSteps = (sigma: number, reach: number): KernelStep[] => {
  const weightAt = (cell: number) =>
    cell > reach ? 0 : Math.exp(-(cell * cell) / (2 * sigma * sigma));
  const steps: KernelStep[] = [];
  let total = 1;
  for (let cell = 1; cell <= reach; cell += 2) {
    const near = weightAt(cell);
    const far = weightAt(cell + 1);
    const weight = near + far;
    steps.push({
      offset: cell + far / weight,
      alphas: [weight / (total + weight), weight / (total + 2 * weight)],
    });
    total += 2 * weight;
  }
  return steps;
};
