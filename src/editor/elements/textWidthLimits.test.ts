import { describe, expect, it } from "vitest";
import {
  isSameAsAutomaticWidth,
  textWidthLimits,
  unbreakableParts,
} from "./textWidthLimits";

describe("unbreakableParts", () => {
  it("separa las palabras y parte después de un guion, como Konva", () => {
    expect(unbreakableParts("hola  bien-estar")).toEqual([
      "hola",
      "bien-",
      "estar",
    ]);
  });
});

describe("isSameAsAutomaticWidth", () => {
  it("lo más ancho que deja el asa cuenta como automático; más estrecho, no", () => {
    const paragraph = {
      widestPart: 40,
      widestParagraph: 100,
      padding: 10,
      maxVisibleWidth: 500,
    };
    const { min, max } = textWidthLimits(paragraph);
    const automaticWidth = 120;
    expect(isSameAsAutomaticWidth(max, automaticWidth)).toBe(true);
    expect(isSameAsAutomaticWidth(automaticWidth - 0.5, automaticWidth)).toBe(
      false
    );
    expect(isSameAsAutomaticWidth(min, automaticWidth)).toBe(false);
  });

  it("una palabra más ancha que el máximo del ancho automático se queda fija: si no, se partiría", () => {
    const { max } = textWidthLimits({
      widestPart: 600,
      widestParagraph: 600,
      padding: 10,
      maxVisibleWidth: 500,
    });
    expect(isSameAsAutomaticWidth(max, 500)).toBe(false);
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
