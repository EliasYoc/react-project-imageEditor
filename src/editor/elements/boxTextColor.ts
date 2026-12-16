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
 * Blanco o negro: el que tiene más contraste (WCAG) con `color`. Su
 * transparencia no cuenta: no se sabe qué hay debajo.
 */
const contrastingBlackOrWhite = (color: Rgba): Rgba => {
  const luminance = relativeLuminance(color);
  const withWhite = contrastRatio(luminance, relativeLuminance(WHITE_TEXT));
  const withBlack = contrastRatio(luminance, relativeLuminance(BLACK_TEXT));
  return withWhite > withBlack ? WHITE_TEXT : BLACK_TEXT;
};

/** El color automático del texto: blanco o negro, el que se lee sobre la caja. */
export const readableTextColor = (boxColor: Rgba): Rgba =>
  contrastingBlackOrWhite(boxColor);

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
 * El contorno que contrasta con el color con que se pinta el texto: negro con
 * uno claro y blanco con uno oscuro.
 */
export const contrastingStrokeColor = (paintedColor: Rgba): Rgba =>
  contrastingBlackOrWhite(paintedColor);

type TextColors = Pick<TextStyle, "color" | "customColor">;

/**
 * El color del contorno cuando cambia el color con que se pinta el texto (el
 * propio o, sin él, el automático; ver `paintedTextColor`): el que contrasta
 * con el nuevo, con la transparencia que ya tenía. Null si lo que se pinta no
 * cambia, o si el contorno no es blanco ni negro: ese color lo eligió el
 * usuario y se respeta.
 */
export const strokeColorForTextChange = (
  before: TextColors,
  after: TextColors & Pick<TextStyle, "stroke">
): Rgba | null => {
  const painted = paintedTextColor(after);
  const strokeColor = after.stroke.color;
  if (isSameColor(paintedTextColor(before), painted)) return null;
  if (!isBlackOrWhite(strokeColor)) return null;
  return { ...contrastingStrokeColor(painted), a: strokeColor.a };
};
