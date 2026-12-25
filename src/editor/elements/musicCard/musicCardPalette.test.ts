import { describe, expect, it } from "vitest";
import { contrastRatio, relativeLuminance } from "../../model/color";
import {
  NO_COVER_COLORS,
  musicCardPalette,
  pickCoverColors,
} from "./musicCardPalette";

const pixelsOf = (...colors: [number, number, number, number][]) =>
  new Uint8ClampedArray(colors.flat());

const contrastWithWhite = (color: { r: number; g: number; b: number }) =>
  contrastRatio(relativeLuminance(color), 1);

describe("pickCoverColors", () => {
  it("el fondo «Carátula» deja leer el texto blanco, aunque la carátula sea clara", () => {
    for (const color of [
      [255, 230, 120, 255],
      [250, 250, 250, 255],
      [120, 200, 255, 255],
      [20, 10, 40, 255],
    ] as [number, number, number, number][]) {
      const { base } = pickCoverColors(pixelsOf(color));
      expect(contrastWithWhite(base)).toBeGreaterThanOrEqual(7);
    }
  });

  it("las barras se leen sobre el blanco del color «Claro»", () => {
    const { accentDark } = pickCoverColors(pixelsOf([255, 220, 60, 255]));
    expect(contrastWithWhite(accentDark)).toBeGreaterThanOrEqual(3);
  });

  it("manda el color vivo, no el gris del fondo", () => {
    const gray: [number, number, number, number] = [128, 128, 128, 255];
    const { base } = pickCoverColors(
      pixelsOf(gray, gray, gray, [230, 40, 40, 255])
    );
    expect(base.r).toBeGreaterThan(base.g + 20);
    expect(base.r).toBeGreaterThan(base.b + 20);
  });

  it("una carátula transparente da los grises de sin carátula", () => {
    expect(pickCoverColors(pixelsOf([255, 0, 0, 0]))).toEqual(NO_COVER_COLORS);
  });
});

describe("musicCardPalette", () => {
  it("«Claro» y «Oscuro» no dependen de la carátula, salvo las barras", () => {
    const light = musicCardPalette("light", NO_COVER_COLORS);
    expect(light.background).toBe("#ffffff");
    expect(light.accent).toBe("rgb(85, 85, 85)");
    expect(musicCardPalette("dark", NO_COVER_COLORS).background).toBe(
      "#151515"
    );
    expect(musicCardPalette("cover", NO_COVER_COLORS).background).toBe(
      "rgb(56, 56, 56)"
    );
  });
});
