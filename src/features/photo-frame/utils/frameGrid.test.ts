import { describe, expect, it } from "vitest";
import { frameGrid } from "./frameGrid";

const BOX = { width: 190, height: 228 };
const PORTRAIT = { width: 1000, height: 1800 };

describe("frameGrid", () => {
  it("uno solo va en el centro, sin pasar de la escala máxima", () => {
    const { scale, centers } = frameGrid(1, BOX, PORTRAIT, 2);
    expect(scale).toBe(2);
    expect(centers).toHaveLength(1);
    expect(centers[0].x).toBeCloseTo(0);
    expect(centers[0].y).toBeCloseTo(0);
  });

  it.each([2, 3, 4, 5, 7, 10])(
    "%i marcos caben en la zona, centrados y sin taparse, en un lienzo alto y en uno ancho",
    (count) => {
      for (const area of [PORTRAIT, { width: 1800, height: 700 }]) {
        const { scale, size, centers } = frameGrid(count, BOX, area, 4);
        const [width, height] = [BOX.width * scale, BOX.height * scale];
        expect(centers).toHaveLength(count);
        expect(size.width).toBeLessThanOrEqual(area.width + 0.01);
        expect(size.height).toBeLessThanOrEqual(area.height + 0.01);
        for (const [index, one] of centers.entries()) {
          expect(Math.abs(one.x) + width / 2).toBeLessThanOrEqual(
            size.width / 2 + 0.01
          );
          expect(Math.abs(one.y) + height / 2).toBeLessThanOrEqual(
            size.height / 2 + 0.01
          );
          for (const other of centers.slice(index + 1)) {
            const isApart =
              Math.abs(one.x - other.x) > width ||
              Math.abs(one.y - other.y) > height;
            expect(isApart).toBe(true);
          }
        }
      }
    }
  );

  it("la última fila, si no se llena, queda centrada", () => {
    const { centers } = frameGrid(5, BOX, PORTRAIT, 4);
    const lastRow = centers.filter(({ y }) => y === centers[4].y);
    const middle = lastRow.reduce((sum, { x }) => sum + x, 0) / lastRow.length;
    expect(middle).toBeCloseTo(0);
  });
});
