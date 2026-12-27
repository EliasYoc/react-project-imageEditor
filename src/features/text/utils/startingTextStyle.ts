import { createDefaultTextStyle } from "../../../editor/model/factories";
import type { TextElement, TextStyle } from "../../../editor/model/types";
import { isDeepEqual } from "../../../lib/isDeepEqual";

/**
 * Los ajustes de «Fuente y estilo», como en un texto nuevo. Lo que no está en
 * ese panel no se toca: el grosor, la alineación y el tamaño (los tres, en la
 * barra o en su slider) y «Fondo líquido» (en la barra de debajo del texto).
 */
export const startingTextStyle = (text: TextElement): Partial<TextStyle> => {
  const { fontId, lineHeight, letterSpacing, ...style } =
    createDefaultTextStyle();
  const { customColor, gradient, stroke, shadow } = style;
  const { isGooey } = text.background;
  return {
    fontId,
    lineHeight,
    letterSpacing,
    customColor,
    gradient,
    stroke,
    shadow,
    background: { ...style.background, isGooey },
  };
};

/** Si «Restablecer» no cambiaría nada. */
export const hasStartingStyle = (text: TextElement) =>
  isDeepEqual({ ...text, ...startingTextStyle(text) }, text);
