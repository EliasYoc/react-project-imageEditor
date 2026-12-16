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

const WHITE_TEXT: Rgba = { r: 255, g: 255, b: 255, a: 1 };
const BLACK_TEXT: Rgba = { r: 0, g: 0, b: 0, a: 1 };

/**
 * Blanco o negro: el que tiene más contraste (WCAG) con el color de la caja.
 * La transparencia de la caja no cuenta: no se sabe qué hay debajo.
 */
export const readableTextColor = (boxColor: Rgba): Rgba => {
  const box = relativeLuminance(boxColor);
  const withWhite = contrastRatio(box, relativeLuminance(WHITE_TEXT));
  const withBlack = contrastRatio(box, relativeLuminance(BLACK_TEXT));
  return withWhite > withBlack ? WHITE_TEXT : BLACK_TEXT;
};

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

const isBlackOrWhite = ({ r, g, b }: Rgba) =>
  (r === 0 && g === 0 && b === 0) || (r === 255 && g === 255 && b === 255);

/**
 * El contorno que contrasta con el color automático del texto: negro con el
 * texto blanco y blanco con el negro.
 */
export const contrastingStrokeColor = (textColor: Rgba): Rgba =>
  isSameColor(textColor, WHITE_TEXT) ? BLACK_TEXT : WHITE_TEXT;

/**
 * El color del contorno cuando el color automático del texto pasa a
 * `textColor`: el que contrasta con él, con la transparencia que ya tenía.
 * Solo si el contorno es blanco o negro; si es de otro color, lo eligió el
 * usuario y se respeta (null).
 */
export const strokeColorForTextColor = (
  strokeColor: Rgba,
  textColor: Rgba
): Rgba | null =>
  isBlackOrWhite(strokeColor)
    ? { ...contrastingStrokeColor(textColor), a: strokeColor.a }
    : null;
