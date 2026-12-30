import { describe, expect, it } from "vitest";
import { fromOklch, toOklch } from "./oklch";

const degrees = (radians: number) => ((radians * 180) / Math.PI + 360) % 360;

describe("oklch", () => {
  // Los que da `oklch(from …)` en Edge.
  it.each([
    [{ r: 255, g: 0, b: 0 }, 0.628, 0.2577, 29.2],
    [{ r: 0, g: 122, b: 255 }, 0.603, 0.2176, 257.4],
    [{ r: 255, g: 204, b: 0 }, 0.8652, 0.1768, 90.4],
  ])("da lo mismo que el navegador: %o", (color, lightness, chroma, hue) => {
    const result = toOklch(color);
    expect(result.lightness).toBeCloseTo(lightness, 2);
    expect(result.chroma).toBeCloseTo(chroma, 2);
    expect(Math.abs(degrees(result.hue) - hue)).toBeLessThan(0.5);
  });

  it("ida y vuelta, el color no cambia", () => {
    for (const r of [0, 51, 128, 255]) {
      for (const g of [0, 51, 128, 255]) {
        for (const b of [0, 51, 128, 255]) {
          expect(fromOklch(toOklch({ r, g, b }))).toEqual({ r, g, b });
        }
      }
    }
  });

  it("si no se puede pintar tan vivo, baja el croma y conserva el tono y la claridad", () => {
    const vivid = { ...toOklch({ r: 0, g: 122, b: 255 }), lightness: 0.95 };
    const result = toOklch(fromOklch(vivid));
    expect(result.lightness).toBeCloseTo(0.95, 2);
    expect(result.chroma).toBeLessThan(0.05);
    expect(Math.abs(degrees(result.hue) - degrees(vivid.hue))).toBeLessThan(6);
  });
});
