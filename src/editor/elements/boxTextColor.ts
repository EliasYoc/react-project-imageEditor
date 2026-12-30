import { contrastRatio, relativeLuminance } from "../model/color";
import type { Rgba, TextBackground, TextStyle } from "../model/types";

/**
 * El color con que se pinta el texto: el propio si lo tiene («Color propio»
 * en «Fuente y estilo»); si no, el automático, blanco o negro según la caja.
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

const WHITE: Rgba = { r: 255, g: 255, b: 255, a: 1 };
const BLACK: Rgba = { r: 0, g: 0, b: 0, a: 1 };

/** Blanco o negro: el que tiene más contraste (WCAG) con `luminance`. */
export const contrastingBlackOrWhite = (luminance: number): Rgba => {
  const withWhite = contrastRatio(luminance, relativeLuminance(WHITE));
  const withBlack = contrastRatio(luminance, relativeLuminance(BLACK));
  return withWhite > withBlack ? WHITE : BLACK;
};

/**
 * El color automático del texto: blanco o negro, el que se lee sobre la caja.
 * La transparencia de la caja no cuenta: no se sabe qué hay debajo.
 */
export const readableTextColor = (boxColor: Rgba): Rgba =>
  contrastingBlackOrWhite(relativeLuminance(boxColor));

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

const isSameColor = (a: Rgba, b: Rgba) =>
  a.r === b.r && a.g === b.g && a.b === b.b && a.a === b.a;

/**
 * El color automático que toma el texto al cambiar su caja de fondo: si la
 * caja se activa o cambia de color, blanco o negro según la caja. Si no,
 * null: el texto conserva el suyo (al cambiar el margen o las esquinas, o al
 * quitar la caja). Con «Color propio» también cambia, pero no se ve: se pinta
 * el propio (ver `paintedTextColor`), y al quitarlo ya está el que toca.
 */
export const textColorForBoxChange = (
  before: TextBackground,
  after: TextBackground
): Rgba | null => {
  if (!after.isEnabled) return null;
  if (before.isEnabled && isSameColor(before.color, after.color)) return null;
  return readableTextColor(after.color);
};
