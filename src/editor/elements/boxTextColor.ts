import { contrastRatio, relativeLuminance } from "../model/color";
import type { Rgba, TextBackground, TextStyle } from "../model/types";

/**
 * El color con que se pinta el texto: el propio si lo tiene («Color propio»
 * en «Fuente y estilo»); si no, el que toca según su diseño (`textDesign.ts`).
 */
export const paintedTextColor = ({
  color,
  customColor,
}: Pick<TextStyle, "color" | "customColor">): Rgba => customColor ?? color;

/**
 * El color con que se pinta la caja de fondo: con «Fondo desenfocado», con su
 * propia opacidad, que siempre lo deja ver.
 */
export const paintedBoxColor = ({
  color,
  isBlurred,
  blurredOpacity,
}: TextBackground): Rgba =>
  isBlurred ? { ...color, a: blurredOpacity } : color;

/** Si son el mismo color, sin contar la transparencia. */
export const isSameRgb = (one: Rgba, other: Rgba) =>
  one.r === other.r && one.g === other.g && one.b === other.b;

export const WHITE: Rgba = { r: 255, g: 255, b: 255, a: 1 };
export const BLACK: Rgba = { r: 0, g: 0, b: 0, a: 1 };

/**
 * Si las letras van en el blanco o el negro que salen solos: los filtros que
 * lo necesitan (Neón, Purpurina…) usan entonces su propio color. Un color
 * principal, su pareja, «Color propio» o un degradado se respetan.
 */
export const isAutomaticBlackOrWhite = ({
  color,
  customColor,
  gradient,
}: Pick<TextStyle, "color" | "customColor" | "gradient">) =>
  !customColor &&
  !gradient &&
  (isSameRgb(color, WHITE) || isSameRgb(color, BLACK));

/** Blanco o negro: el que tiene más contraste (WCAG) con `luminance`. */
export const contrastingBlackOrWhite = (luminance: number): Rgba => {
  const withWhite = contrastRatio(luminance, relativeLuminance(WHITE));
  const withBlack = contrastRatio(luminance, relativeLuminance(BLACK));
  return withWhite > withBlack ? WHITE : BLACK;
};

const average = (values: number[]) =>
  values.reduce((sum, value) => sum + value, 0) / values.length;

/**
 * Luminosidad de lo que se ve dentro de las letras: la del color con que se
 * pinta el texto o, con degradado, la media de sus colores. La transparencia
 * no cuenta.
 */
export const fillLuminance = (
  style: Pick<TextStyle, "color" | "customColor" | "gradient">
): number =>
  style.gradient
    ? average(style.gradient.stops.map((stop) => relativeLuminance(stop.color)))
    : relativeLuminance(paintedTextColor(style));

/**
 * El color con que se pinta el contorno: el elegido o, con «Contraste
 * automático» (sin color elegido), negro o blanco, el que contrasta con el
 * relleno del texto (`fillLuminance`). Se calcula al pintar, así que sigue
 * solo al texto: a la caja, a «Color propio» y al degradado.
 */
export const paintedStrokeColor = (
  style: Pick<TextStyle, "color" | "customColor" | "gradient" | "stroke">
): Rgba =>
  style.stroke.customColor ?? contrastingBlackOrWhite(fillLuminance(style));
