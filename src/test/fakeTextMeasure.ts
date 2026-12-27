import { letterSpacingPx } from "../editor/elements/letterSpacing";
import { textPadding, type TextNodeInput } from "../editor/elements/nodeConfig";
import type { Size } from "../editor/model/types";

/**
 * `measureTextBox` de mentira para los tests (Konva no puede medir texto en
 * jsdom): cada letra ocupa la mitad del tamaño de letra (un poco más en
 * negrita), más el interletrado, y cada línea, el tamaño por el interlineado, más el margen. Lo que
 * mide el texto real se comprueba en el e2e.
 */
export const fakeMeasureTextBox = (element: TextNodeInput): Size => {
  const padding = textPadding(element);
  const letterWidth =
    element.fontSize * (element.fontWeight >= 700 ? 0.6 : 0.5) +
    letterSpacingPx(element);
  return {
    width: element.text.length * letterWidth + 2 * padding,
    height: element.fontSize * element.lineHeight + 2 * padding,
  };
};
