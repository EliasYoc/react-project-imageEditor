import { contrastRatio, relativeLuminance } from "../model/color";
import type { Rgba, TextBackground } from "../model/types";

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
 * El color que toma el texto al cambiar su caja de fondo: si la caja se
 * activa o cambia de color, blanco o negro según la caja (el texto ya no
 * tiene un selector de color propio). Si no, null: el texto conserva el suyo
 * (al cambiar el margen o las esquinas, o al quitar la caja).
 */
export const textColorForBoxChange = (
  before: TextBackground,
  after: TextBackground
): Rgba | null => {
  if (!after.isEnabled) return null;
  if (before.isEnabled && isSameColor(before.color, after.color)) return null;
  return readableTextColor(after.color);
};
