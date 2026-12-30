import {
  textDesignOf,
  mainTextColor,
  withTextDesign,
} from "../../../editor/elements/textDesign";
import { createDefaultTextStyle } from "../../../editor/model/factories";
import {
  isGooeyLimitReached,
  isGooeyText,
  type Point,
  type TextElement,
  type TextStyle,
} from "../../../editor/model/types";
import { readableColorAt } from "../../../editor/stage/readableColorAt";
import { editorStore } from "../../../editor/store/editorStore";
import { selectTopElement } from "../../../editor/store/selectors";

/** Lo que ocupa una palabra corta, en tamaños de letra. */
const SHORT_WORD = { width: 4, height: 1.3 } as const;

/** La caja y los colores de otro texto con «Fondo líquido». */
const sameGooeyBox = (text: TextElement): Partial<TextStyle> => {
  const { color, customColor, gradient, isMainColorInText } = text;
  return {
    color,
    customColor,
    gradient,
    isMainColorInText,
    background: {
      ...createDefaultTextStyle().background,
      isEnabled: true,
      isGooey: true,
      color: text.background.color,
    },
    barStyle: { design: textDesignOf(text), mainColor: mainTextColor(text) },
  };
};

/**
 * El estilo de un texto nuevo en `center`: sin caja, en blanco o negro según lo
 * que tiene detrás.
 *
 * Si el elemento de más arriba es un texto con «Fondo líquido», lo hereda con
 * sus colores, para que las dos cajas se fundan en una: se suele escribir uno
 * detrás de otro con el mismo estilo.
 */
export const newTextStyle = (
  center: Point,
  fontSize: number
): Partial<TextStyle> => {
  const state = editorStore.getState();
  const top = selectTopElement(state);
  if (isGooeyText(top) && !isGooeyLimitReached(state.log)) {
    return sameGooeyBox(top);
  }
  const mainColor = readableColorAt(center, {
    width: SHORT_WORD.width * fontSize,
    height: SHORT_WORD.height * fontSize,
  });
  return {
    ...withTextDesign(createDefaultTextStyle(), "textOnly", mainColor),
    // «Restablecer» vuelve a este color.
    barStyle: { mainColor },
  };
};
