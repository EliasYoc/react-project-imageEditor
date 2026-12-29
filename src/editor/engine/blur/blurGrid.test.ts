import { describe, expect, it } from "vitest";
import { allCells, blurGrid, cellsAround, kernelSteps } from "./blurGrid";

const STORY = { width: 1080, height: 1920 };

describe("blurGrid", () => {
  it("la copia reducida cubre el documento entero, con celdas casi cuadradas", () => {
    const grid = blurGrid(STORY, 0.4);
    expect(grid.columns * grid.cellWidth).toBeCloseTo(STORY.width);
    expect(grid.rows * grid.cellHeight).toBeCloseTo(STORY.height);
    expect(grid.cellWidth / grid.cellHeight).toBeCloseTo(1, 1);
  });

  it("con más intensidad desenfoca más y la copia es más pequeña", () => {
    const soft = blurGrid(STORY, 0.2);
    const strong = blurGrid(STORY, 1);
    const sigmaInPixels = ({ sigma, cellWidth }: typeof soft) =>
      sigma * cellWidth;
    expect(sigmaInPixels(strong) / sigmaInPixels(soft)).toBeCloseTo(5, 0);
    expect(strong.columns).toBeLessThan(soft.columns);
  });

  it("nunca tiene más celdas que píxeles el documento", () => {
    expect(allCells(blurGrid({ width: 120, height: 80 }, 0.05))).toEqual({
      x: 0,
      y: 0,
      width: 120,
      height: 80,
    });
  });
});

describe("cellsAround", () => {
  const grid = blurGrid(STORY, 0.4);

  it("coge la zona de la caja y las celdas de alrededor que se mezclan con ella", () => {
    const box = { x: 300, y: 500, width: 400, height: 200 };
    const cells = cellsAround(box, grid);
    if (!cells) throw new Error("La caja está dentro del documento");
    const margin = grid.reach * grid.cellWidth;
    expect(cells.x * grid.cellWidth).toBeLessThanOrEqual(box.x - margin);
    expect((cells.x + cells.width) * grid.cellWidth).toBeGreaterThanOrEqual(
      box.x + box.width + margin
    );
    expect(Object.values(cells).every(Number.isInteger)).toBe(true);
  });

  it("no sale del documento, y fuera de él no hay nada que desenfocar", () => {
    const { columns } = grid;
    const atEdge = { x: 1000, y: -50, width: 300, height: 100 };
    const cells = cellsAround(atEdge, grid);
    expect(cells?.y).toBe(0);
    expect((cells?.x ?? 0) + (cells?.width ?? 0)).toBe(columns);
    const outside = { x: 5000, y: 0, width: 100, height: 100 };
    expect(cellsAround(outside, grid)).toBeNull();
  });
});

describe("kernelSteps", () => {
  /** El peso final de cada copia después de poner todas, una sobre otra. */
  const finalWeights = (sigma: number, reach: number) => {
    const weights = new Map([[0, 1]]);
    const paint = (offset: number, alpha: number) => {
      for (const [other, weight] of weights) {
        weights.set(other, weight * (1 - alpha));
      }
      weights.set(offset, alpha);
    };
    for (const { offset, alphas } of kernelSteps(sigma, reach)) {
      paint(offset, alphas[0]);
      paint(-offset, alphas[1]);
    }
    return weights;
  };

  it("las copias suman la imagen entera y pesan igual a los dos lados", () => {
    const weights = finalWeights(2, 5);
    const total = [...weights.values()].reduce((sum, value) => sum + value, 0);
    expect(total).toBeCloseTo(1);
    for (const [offset, weight] of weights) {
      expect(weights.get(-offset)).toBeCloseTo(weight);
    }
  });

  it("desenfoca lo que dice sigma", () => {
    let variance = 0;
    for (const [offset, weight] of finalWeights(2, 5)) {
      variance += weight * offset * offset;
    }
    // Algo menos que 2: se corta a 2,5 sigmas.
    expect(Math.sqrt(variance)).toBeGreaterThan(1.75);
    expect(Math.sqrt(variance)).toBeLessThan(2.05);
  });

  it("sin intensidad no hay copias", () => {
    expect(kernelSteps(0, 0)).toEqual([]);
  });
});
