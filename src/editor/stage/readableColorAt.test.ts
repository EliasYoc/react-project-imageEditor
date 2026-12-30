import { describe, expect, it } from "vitest";
import { relativeLuminance } from "../model/color";
import { whiteIfReadable } from "./readableColorAt";

const colorOver = (r: number, g: number, b: number) =>
  whiteIfReadable(relativeLuminance({ r, g, b })).r === 255
    ? "blanco"
    : "negro";

describe("whiteIfReadable", () => {
  it("blanco sobre lo oscuro y los tonos medios de una foto", () => {
    expect(colorOver(0, 0, 0)).toBe("blanco");
    expect(colorOver(90, 130, 60)).toBe("blanco"); // césped
    expect(colorOver(190, 110, 80)).toBe("blanco"); // atardecer
  });

  it("negro sobre lo claro", () => {
    expect(colorOver(255, 255, 255)).toBe("negro");
    expect(colorOver(200, 150, 120)).toBe("negro"); // piel
    expect(colorOver(255, 204, 0)).toBe("negro");
  });
});
