import {
  MIN_TITLE_CONTRAST,
  TOAST_KIND_COLORS,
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
  const kinds = Object.keys(TOAST_KIND_COLORS) as ToastKind[];
  const themes: ToastTheme[] = ["light", "dark"];

  it.each(kinds.flatMap((kind) => themes.map((theme) => [kind, theme])))(
    "el título de %s sobre el fondo %s se lee",
    (kind, theme) => {
      const colors = toastColors({
        kind: kind as ToastKind,
        theme: theme as ToastTheme,
        accent: null,
      });
      expect(
        contrastRatio(parseCss(colors.title), parseCss(colors.background))
      ).toBeGreaterThanOrEqual(MIN_TITLE_CONTRAST);
    }
  );

  it("un color propio se usa tal cual en el icono", () => {
    const orange = { r: 255, g: 122, b: 0 };
    const colors = toastColors({
      kind: "info",
      theme: "light",
      accent: orange,
    });
    expect(colors.accent).toEqual(orange);
  });
});
