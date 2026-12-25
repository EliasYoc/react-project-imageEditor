import { contrastRatio, relativeLuminance } from "../../model/color";
import type { MusicCardTone, Rgba } from "../../model/types";

type Rgb = Pick<Rgba, "r" | "g" | "b">;

/** Los colores que salen de una carátula (ver `pickCoverColors`). */
export interface CoverColors {
  /** El fondo del color «Carátula»: oscuro, para que el texto blanco se lea. */
  base: Rgb;
  /** Las barras y la onda sobre un fondo oscuro. */
  accentLight: Rgb;
  /** Las barras y la onda sobre el fondo blanco del color «Claro». */
  accentDark: Rgb;
}

/** Todo lo que pinta una tarjeta en un color, como texto CSS. */
export interface MusicCardPalette {
  background: string;
  text: string;
  /** El artista y los tiempos. */
  secondary: string;
  /** Las barras de la Píldora y la parte de la onda que ya sonó. */
  accent: string;
  /** El fondo de la barra de avance y la onda que aún no sonó. */
  track: string;
  /** El plástico del Casete. */
  shell: string;
  /** Los tornillos del Casete. */
  screw: string;
  /** El marco de la Polaroid y su texto. */
  frame: string;
  ink: string;
  inkSecondary: string;
}

/** Sin carátula: grises, como en los bocetos. */
export const NO_COVER_COLORS: CoverColors = {
  base: { r: 56, g: 56, b: 56 },
  accentLight: { r: 207, g: 207, b: 207 },
  accentDark: { r: 85, g: 85, b: 85 },
};

const WHITE_LUMINANCE = 1;
/** El fondo «Carátula» con el blanco: AAA, para que el artista (blanco al 78 %) pase de 4,5. */
const BASE_MIN_CONTRAST = 7;
/** Las barras sobre blanco: el contraste de un elemento gráfico. */
const ACCENT_MIN_CONTRAST = 3;
/** Por debajo, la carátula es gris (blanco y negro, o casi). */
const GRAY_SATURATION = 0.08;

const toHsl = ({ r, g, b }: Rgb) => {
  const [red, green, blue] = [r / 255, g / 255, b / 255];
  const max = Math.max(red, green, blue);
  const min = Math.min(red, green, blue);
  const lightness = (max + min) / 2;
  const chroma = max - min;
  if (chroma === 0) return { hue: 0, saturation: 0, lightness };
  const saturation = chroma / (1 - Math.abs(2 * lightness - 1));
  const hue =
    max === red
      ? ((green - blue) / chroma + 6) % 6
      : max === green
        ? (blue - red) / chroma + 2
        : (red - green) / chroma + 4;
  return { hue: hue * 60, saturation, lightness };
};

const fromHsl = (hue: number, saturation: number, lightness: number): Rgb => {
  const chroma = (1 - Math.abs(2 * lightness - 1)) * saturation;
  const x = chroma * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = lightness - chroma / 2;
  const sector = Math.floor(hue / 60) % 6;
  const [red, green, blue] = [
    [chroma, x, 0],
    [x, chroma, 0],
    [0, chroma, x],
    [0, x, chroma],
    [x, 0, chroma],
    [chroma, 0, x],
  ][sector];
  return {
    r: Math.round((red + m) * 255),
    g: Math.round((green + m) * 255),
    b: Math.round((blue + m) * 255),
  };
};

const contrastWithWhite = (color: Rgb) =>
  contrastRatio(relativeLuminance(color), WHITE_LUMINANCE);

/** El color con ese tono y saturación, oscurecido hasta llegar al contraste. */
const darkenUntil = (
  hue: number,
  saturation: number,
  lightness: number,
  minContrast: number
) => {
  let color = fromHsl(hue, saturation, lightness);
  for (let l = lightness; l > 0 && contrastWithWhite(color) < minContrast;) {
    l = Math.max(0, l - 0.02);
    color = fromHsl(hue, saturation, l);
  }
  return color;
};

/**
 * Los colores de una carátula, a partir de sus píxeles (RGBA, como los da
 * `getImageData`, de una carátula reducida). El color medio pesa más donde la
 * carátula es más viva: así manda el color que se ve, no el gris de un fondo.
 */
export const pickCoverColors = (pixels: Uint8ClampedArray): CoverColors => {
  let [red, green, blue, total] = [0, 0, 0, 0];
  for (let index = 0; index < pixels.length; index += 4) {
    const alpha = pixels[index + 3] / 255;
    if (alpha === 0) continue;
    const pixel = {
      r: pixels[index],
      g: pixels[index + 1],
      b: pixels[index + 2],
    };
    const weight = alpha * (0.15 + toHsl(pixel).saturation);
    red += pixel.r * weight;
    green += pixel.g * weight;
    blue += pixel.b * weight;
    total += weight;
  }
  if (total === 0) return NO_COVER_COLORS;
  const average = { r: red / total, g: green / total, b: blue / total };
  const { hue, saturation, lightness } = toHsl(average);
  const isGray = saturation < GRAY_SATURATION;
  const vivid = isGray ? 0 : Math.min(0.9, Math.max(saturation, 0.55));
  return {
    base: darkenUntil(
      hue,
      isGray ? 0 : Math.min(saturation, 0.55),
      Math.min(lightness, 0.32),
      BASE_MIN_CONTRAST
    ),
    accentLight: fromHsl(hue, vivid, 0.7),
    accentDark: darkenUntil(hue, vivid, 0.45, ACCENT_MIN_CONTRAST),
  };
};

const css = ({ r, g, b }: Rgb) => `rgb(${r}, ${g}, ${b})`;

/** Los colores con que se pinta la tarjeta en ese color. */
export const musicCardPalette = (
  tone: MusicCardTone,
  colors: CoverColors
): MusicCardPalette => {
  switch (tone) {
    case "cover":
      return {
        background: css(colors.base),
        text: "#ffffff",
        secondary: "rgba(255, 255, 255, 0.78)",
        accent: css(colors.accentLight),
        track: "rgba(255, 255, 255, 0.28)",
        shell: css(colors.base),
        screw: "rgba(255, 255, 255, 0.2)",
        frame: css(colors.base),
        ink: "#ffffff",
        inkSecondary: "rgba(255, 255, 255, 0.78)",
      };
    case "light":
      return {
        background: "#ffffff",
        text: "#141414",
        secondary: "#5c5c5c",
        accent: css(colors.accentDark),
        track: "rgba(0, 0, 0, 0.14)",
        shell: "#ece7de",
        screw: "rgba(0, 0, 0, 0.22)",
        frame: "#fbfaf7",
        ink: "#222222",
        inkSecondary: "#5c5c5c",
      };
    case "dark":
      return {
        background: "#151515",
        text: "#ffffff",
        secondary: "#a9a9a9",
        accent: css(colors.accentLight),
        track: "rgba(255, 255, 255, 0.22)",
        shell: "#1c1c1c",
        screw: "rgba(255, 255, 255, 0.18)",
        frame: "#161616",
        ink: "#ffffff",
        inkSecondary: "#a9a9a9",
      };
  }
};
