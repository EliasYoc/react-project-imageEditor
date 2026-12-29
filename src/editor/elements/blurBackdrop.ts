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
import {
  createReducedCopies,
  levelForGrid,
} from "../engine/blur/reducedCopies";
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
  /**
   * Suelta las copias de `whole` que nadie ha pedido desde la llamada
   * anterior. Se llama después de pintar los elementos: quedan las de las
   * intensidades que se ven, sean cuantas sean, y no se acumulan las que
   * pasan al arrastrar el slider.
   */
  releaseUnused: () => void;
}

interface BlurredCopy {
  area: BlurredArea;
  /** Lo de debajo ha cambiado desde que se hizo. */
  isStale: boolean;
  /** Alguien la ha pedido desde el último `releaseUnused`. */
  isUsed: boolean;
}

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
  const below = createReducedCopies(size, drawBelow);
  /** La copia desenfocada de cada intensidad. */
  const copies = new Map<number, BlurredCopy>();

  const makeCopy = (amount: number): BlurredCopy => {
    const grid = blurGrid(size, amount);
    const area = {
      canvas: document.createElement("canvas"),
      cells: allCells(grid),
      grid,
    };
    return { area, isStale: true, isUsed: true };
  };

  return {
    whole(amount) {
      const copy = copies.get(amount) ?? makeCopy(amount);
      copies.set(amount, copy);
      copy.isUsed = true;
      const { area } = copy;
      if (copy.isStale) {
        const level = levelForGrid(area.grid);
        blurCells(
          {
            ...area,
            draw: below.drawFrom(level),
            sourcePixel: 2 ** level,
            into: area.canvas,
          },
          scratch
        );
        copy.isStale = false;
      }
      return area;
    },

    around(rect, amount, drawElements) {
      const grid = blurGrid(size, amount);
      const cells = cellsAround(rect, grid);
      if (!cells) return null;
      const drawBelowBox = below.drawFrom(Math.min(1, levelForGrid(grid)));
      const draw: DrawSharp = (ctx) => {
        drawBelowBox(ctx);
        drawElements(ctx);
      };
      blurCells({ grid, cells, draw, into: areaCanvas }, scratch);
      return { canvas: areaCanvas, cells, grid };
    },

    invalidate() {
      below.invalidate();
      for (const copy of copies.values()) copy.isStale = true;
    },

    releaseUnused() {
      for (const [amount, copy] of copies) {
        if (!copy.isUsed) copies.delete(amount);
        copy.isUsed = false;
      }
    },
  };
};
