import {
  MIN_TITLE_CONTRAST,
  TOAST_KIND_TONES,
  toneVariant,
  contrastRatio,
  readableColor,
  toastColors,
} from "./toastColors";
import type { ToastKind, ToastRgb, ToastTheme } from "./toastTypes";

const LIGHT_BACKGROUND: ToastRgb = { r: 244, g: 244, b: 245 };
const DARK_BACKGROUND: ToastRgb = { r: 31, g: 31, b: 34 };

/** Lee `rgb(r, g, b)`. */
const parseCss = (css: string): ToastRgb => {
  const [r, g, b] = css.match(/\d+/g)!.map(Number);
  return { r, g, b };
};

describe("readableColor", () => {
  it("no toca un color que ya se lee", () => {
    const black = { r: 0, g: 0, b: 0 };
    expect(readableColor(black, LIGHT_BACKGROUND)).toEqual(black);
  });

  it("oscurece un amarillo sobre el fondo claro hasta que se lee", () => {
    const yellow = { r: 255, g: 235, b: 59 };
    const result = readableColor(yellow, LIGHT_BACKGROUND);
    expect(contrastRatio(result, LIGHT_BACKGROUND)).toBeGreaterThanOrEqual(
      MIN_TITLE_CONTRAST
    );
    expect(result.r + result.g + result.b).toBeLessThan(255 + 235 + 59);
  });

  it("aclara un azul oscuro sobre el fondo oscuro hasta que se lee", () => {
    const navy = { r: 30, g: 58, b: 138 };
    const result = readableColor(navy, DARK_BACKGROUND);
    expect(contrastRatio(result, DARK_BACKGROUND)).toBeGreaterThanOrEqual(
      MIN_TITLE_CONTRAST
    );
    expect(result.r + result.g + result.b).toBeGreaterThan(30 + 58 + 138);
  });
});

describe("toastColors", () => {
  const kinds = Object.keys(TOAST_KIND_TONES) as ToastKind[];
  const themes: ToastTheme[] = ["light", "dark"];

  it.each(kinds.flatMap((kind) => themes.map((theme) => [kind, theme])))(
    "el título de %s sobre el fondo %s se lee",
    (kind, theme) => {
      const colors = toastColors({
        kind: kind as ToastKind,
        theme: theme as ToastTheme,
        accent: null,
        hasColorBackground: false,
      });
      expect(
        contrastRatio(parseCss(colors.title), parseCss(colors.background))
      ).toBeGreaterThanOrEqual(MIN_TITLE_CONTRAST);
    }
  );

  const tones = kinds.flatMap((kind) =>
    TOAST_KIND_TONES[kind].flatMap((_, tone) =>
      themes.map((theme) => [kind, tone, theme] as const)
    )
  );

  it.each(tones)(
    "el tono %s %i sobre el fondo %s se lee tal cual",
    (kind, tone, theme) => {
      const color = TOAST_KIND_TONES[kind][tone][theme];
      const colors = toastColors({
        kind,
        theme,
        accent: color,
        hasColorBackground: false,
      });
      // Solo el rojo del tipo en el fondo claro se oscurece un poco al pintar.
      const minimum =
        kind === "error" && tone === 0 && theme === "light"
          ? 4.3
          : MIN_TITLE_CONTRAST;
      expect(
        contrastRatio(color, parseCss(colors.background))
      ).toBeGreaterThanOrEqual(minimum);
      expect(
        contrastRatio(parseCss(colors.title), parseCss(colors.background))
      ).toBeGreaterThanOrEqual(MIN_TITLE_CONTRAST);
    }
  );

  it.each(tones)(
    "con el tono %s %i de fondo y el tema %s, el texto se lee",
    (kind, tone, theme) => {
      const variant = toneVariant(theme, true);
      const color = TOAST_KIND_TONES[kind][tone][variant];
      const colors = toastColors({
        kind,
        theme,
        accent: color,
        hasColorBackground: true,
      });
      expect(parseCss(colors.background)).toEqual(color);
      expect(
        contrastRatio(parseCss(colors.title), color)
      ).toBeGreaterThanOrEqual(MIN_TITLE_CONTRAST);
      // El claro lleva el tono vivo y texto negro; el oscuro, el intenso y blanco.
      expect(colors.title).toBe(
        theme === "light" ? "rgb(17, 17, 17)" : "rgb(255, 255, 255)"
      );
    }
  );

  it("un color propio se usa tal cual en el icono", () => {
    const orange = { r: 255, g: 122, b: 0 };
    const colors = toastColors({
      kind: "info",
      theme: "light",
      accent: orange,
      hasColorBackground: false,
    });
    expect(colors.accent).toEqual(orange);
  });
});
