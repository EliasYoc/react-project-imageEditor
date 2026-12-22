import { describe, expect, it } from "vitest";
import { textWidthLimits, unbreakableParts } from "./textWidthLimits";

describe("unbreakableParts", () => {
  it("separa las palabras y parte después de un guion, como Konva", () => {
    expect(unbreakableParts("hola  bien-estar")).toEqual([
      "hola",
      "bien-",
      "estar",
    ]);
  });
});

describe("textWidthLimits", () => {
  // Margen de 10 a cada lado; el 1 de más es para que quepa sin partirse.
  const measures = {
    widestPart: 80,
    widestParagraph: 300,
    padding: 10,
    maxVisibleWidth: 900,
  };

  it("como poco, la palabra más ancha; como mucho, el texto en una línea", () => {
    expect(textWidthLimits(measures)).toEqual({ min: 101, max: 321 });
  });

  it("como mucho, lo que llega el ancho automático", () => {
    expect(textWidthLimits({ ...measures, maxVisibleWidth: 200 })).toEqual({
      min: 101,
      max: 200,
    });
  });

  it("una palabra más ancha que el máximo no se parte: gana la palabra", () => {
    expect(textWidthLimits({ ...measures, maxVisibleWidth: 50 })).toEqual({
      min: 101,
      max: 101,
    });
  });
});
