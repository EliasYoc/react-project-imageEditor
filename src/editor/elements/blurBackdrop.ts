import type { Size } from "../model/types";
import {
  blurCells,
  type BlurScratch,
  type DrawSharp,
} from "../engine/blur/blurCells";
import {
  allCells,
  blurGrid,
  cellsAround,
  type BlurGrid,
} from "../engine/blur/blurGrid";
import type { PixelRect } from "../engine/webgl/tiles";

/** Una parte del documento desenfocada (se pinta con `drawBlurredCells`). */
export interface BlurredArea {
  canvas: HTMLCanvasElement;
  cells: PixelRect;
  grid: BlurGrid;
}

/** Lo que hay debajo de los elementos, desenfocado para sus cajas. */
export interface BlurBackdrop {
  /**
   * Todo el documento sin los elementos, desenfocado con esa intensidad. Se
   * calcula una vez para todas las cajas y se guarda hasta `invalidate`.
   */
  whole: (amount: number) => BlurredArea;
  /**
   * Lo que hace falta para una caja que ocupa `rect` (en píxeles del
   * documento), con los elementos que pinta `drawElements` encima. Se calcula
   * en cada llamada y vale hasta la siguiente. null: fuera del documento.
   */
  around: (
    rect: PixelRect,
    amount: number,
    drawElements: DrawSharp
  ) => BlurredArea | null;
  /** Lo que hay debajo de los elementos ha cambiado. */
  invalidate: () => void;
}

/**
 * Copias guardadas como mucho: una por intensidad. Al arrastrar el slider,
 * cada valor pide la suya.
 */
const MAX_COPIES = 4;

/**
 * `drawBelow` pinta lo que hay debajo de los elementos (el fondo y los
 * trazos), en píxeles del documento.
 */
export const createBlurBackdrop = (
  size: Size,
  drawBelow: DrawSharp
): BlurBackdrop => {
  const scratch: BlurScratch = [];
  const areaCanvas = document.createElement("canvas");
  /** De la que hace más tiempo que no se usa a la última. */
  const copies = new Map<number, { area: BlurredArea; isStale: boolean }>();

  const makeCopy = (amount: number) => {
    const [oldest] = copies.keys();
    if (copies.size >= MAX_COPIES) copies.delete(oldest);
    const grid = blurGrid(size, amount);
    return {
      area: {
        canvas: document.createElement("canvas"),
        cells: allCells(grid),
        grid,
      },
      isStale: true,
    };
  };

  return {
    whole(amount) {
      const copy = copies.get(amount) ?? makeCopy(amount);
      copies.delete(amount);
      copies.set(amount, copy);
      const { area } = copy;
      if (copy.isStale) {
        blurCells({ ...area, draw: drawBelow, into: area.canvas }, scratch);
        copy.isStale = false;
      }
      return area;
    },

    around(rect, amount, drawElements) {
      const grid = blurGrid(size, amount);
      const cells = cellsAround(rect, grid);
      if (!cells) return null;
      const draw: DrawSharp = (ctx) => {
        drawBelow(ctx);
        drawElements(ctx);
      };
      blurCells({ grid, cells, draw, into: areaCanvas }, scratch);
      return { canvas: areaCanvas, cells, grid };
    },

    invalidate() {
      for (const [amount, copy] of copies) {
        // Nadie la ha usado desde el cambio anterior: ya no hace falta.
        if (copy.isStale) copies.delete(amount);
        copy.isStale = true;
      }
    },
  };
};
