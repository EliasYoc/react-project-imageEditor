import { readableTextColor } from "../../../editor/elements/boxTextColor";
import { createDefaultTextStyle } from "../../../editor/model/factories";
import type { TextElement, TextStyle } from "../../../editor/model/types";
import { isDeepEqual } from "../../../lib/isDeepEqual";

/**
 * Los ajustes de «Fuente y estilo» como si el panel no se hubiera usado: lo
 * que se eligió en la barra (`barStyle`) y, lo demás, como en un texto nuevo.
 * Lo que no está en ese panel no se toca: el grosor, la alineación, el tamaño
 * y los efectos de la caja («Fondo líquido» y «Fondo desenfocado»; la
 * intensidad de este sí vuelve a la de un texto nuevo).
 */
export const startingTextStyle = (text: TextElement): Partial<TextStyle> => {
  const start = createDefaultTextStyle();
  const { stroke, shadow, background } = start;
  const {
    fontId = start.fontId,
    hasStroke = stroke.isEnabled,
    hasShadow = shadow.isEnabled,
    hasBox = background.isEnabled,
    boxColor = background.color,
    blurredOpacity = background.blurredOpacity,
  } = text.barStyle ?? {};
  return {
    fontId,
    lineHeight: start.lineHeight,
    letterSpacing: start.letterSpacing,
    // Sin caja, el store no recalcula el color automático.
    color: readableTextColor(boxColor),
    customColor: start.customColor,
    gradient: start.gradient,
    stroke: { ...stroke, isEnabled: hasStroke },
    shadow: { ...shadow, isEnabled: hasShadow },
    background: {
      ...background,
      isEnabled: hasBox,
      color: boxColor,
      isGooey: text.background.isGooey,
      isBlurred: text.background.isBlurred,
      blurredOpacity,
    },
  };
};

/** Si no hay nada cambiado desde el panel: «Restablecer» no haría nada. */
export const hasStartingStyle = (text: TextElement) =>
  isDeepEqual({ ...text, ...startingTextStyle(text) }, text);
