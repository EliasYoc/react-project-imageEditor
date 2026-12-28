import { describe, expect, it } from "vitest";
import { contrastRatio, relativeLuminance } from "../../model/color";
import { MUSIC_CARD_COLOR_LIST } from "./musicCardColors";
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

type Rgb = [number, number, number];

/** Un color «#rrggbb» o «rgba(…)» de la paleta, pintado sobre `under`. */
const paint = (css: string, under: Rgb = [255, 255, 255]): Rgb => {
  if (css.startsWith("#")) {
    return [1, 3, 5].map((at) => parseInt(css.slice(at, at + 2), 16)) as Rgb;
  }
  const [r, g, b, alpha = 1] = css.match(/[\d.]+/g)!.map(Number);
  return [r, g, b].map(
    (channel, index) => channel * alpha + under[index] * (1 - alpha)
  ) as Rgb;
};

const contrast = (color: string, background: string) => {
  const [under, over] = [paint(background), paint(color, paint(background))];
  const [a, b] = [under, over].map(([r, g, b]) =>
    relativeLuminance({ r, g, b })
  );
  return contrastRatio(a, b);
};

describe("musicCardPalette", () => {
  it("en todos los colores de «Claro» y «Oscuro» se leen el título, el artista y las barras", () => {
    for (const tone of ["light", "dark"] as const) {
      for (const color of MUSIC_CARD_COLOR_LIST) {
        const card = musicCardPalette({ tone, color }, NO_COVER_COLORS);
        const label = `${tone} ${color}`;
        expect(contrast(card.text, card.background), label).toBeGreaterThan(7);
        for (const [ink, under] of [
          [card.secondary, card.background],
          [card.inkSecondary, card.frame],
        ]) {
          expect(contrast(ink, under), label).toBeGreaterThan(4.5);
        }
        expect(contrast(card.accent, card.background), label).toBeGreaterThan(
          3
        );
      }
    }
  });

  it("«Claro» y «Oscuro» no dependen de la carátula, salvo las barras", () => {
    const light = musicCardPalette(
      { tone: "light", color: 0 },
      NO_COVER_COLORS
    );
    expect(light.background).toBe("#ffffff");
    expect(light.accent).toBe("rgb(85, 85, 85)");
    expect(
      musicCardPalette({ tone: "dark", color: 0 }, NO_COVER_COLORS).background
    ).toBe("#151515");
    expect(
      musicCardPalette({ tone: "cover", color: 3 }, NO_COVER_COLORS).background
    ).toBe("rgb(56, 56, 56)");
  });
});
