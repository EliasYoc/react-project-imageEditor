import { describe, expect, it } from "vitest";
import { movedCrop } from "./movedCrop";

const PORTRAIT = { width: 3000, height: 4000 };
const CENTERED = { x: 0.5, y: 0.5, zoom: 1 };
/** En el marco, la foto mide 100 px de lado. */
const move = (crop: typeof CENTERED, x: number, y: number, photo = PORTRAIT) =>
  movedCrop(crop, photo, 100, { x, y });

describe("movedCrop", () => {
  it("la foto sigue al dedo, hasta su borde", () => {
    // De alto sobran 1000 px de la foto, que en pantalla son 33,3.
    expect(move(CENTERED, 0, 10).y).toBeCloseTo(0.2);
    expect(move(CENTERED, 0, -10).y).toBeCloseTo(0.8);
    expect(move(CENTERED, 0, 500).y).toBe(0);
    expect(move(CENTERED, 0, -500).y).toBe(1);
  });

  it("donde no sobra foto no se mueve; más cerca, sí", () => {
    expect(move(CENTERED, 40, 0)).toEqual(CENTERED);
    const square = { width: 2000, height: 2000 };
    expect(move(CENTERED, 40, 40, square)).toEqual(CENTERED);
    // Al doble de cerca sobra tanto como se ve: 100 px de pantalla.
    expect(move({ ...CENTERED, zoom: 2 }, 25, 25, square)).toEqual({
      x: 0.25,
      y: 0.25,
      zoom: 2,
    });
  });
});
