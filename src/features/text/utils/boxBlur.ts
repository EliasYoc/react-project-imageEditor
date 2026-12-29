import { createDefaultTextStyle } from "../../../editor/model/factories";
import type { TextBackground, TextElement } from "../../../editor/model/types";
import { editorStore } from "../../../editor/store/editorStore";
import {
  BLUR_NEEDS_BOX_MESSAGE,
  BLUR_NOT_WITH_GOOEY_MESSAGE,
} from "../constants/boxBlur";

/** Por qué no se puede usar «Fondo desenfocado» en esa caja; null si se puede. */
export const boxBlurObstacle = ({ isEnabled, isGooey }: TextBackground) => {
  if (!isEnabled) return BLUR_NEEDS_BOX_MESSAGE;
  return isGooey ? BLUR_NOT_WITH_GOOEY_MESSAGE : null;
};

/**
 * Activa o quita «Fondo desenfocado», en la barra y en «Fuente y estilo». Al
 * activarlo, la caja se pone al 50 %, para que se note; al quitarlo, vuelve a
 * la opacidad que tenía.
 */
export const setBoxBlur = (
  { id, background }: Pick<TextElement, "id" | "background">,
  isBlurred: boolean
) => {
  const { blurredOpacity } = createDefaultTextStyle().background;
  editorStore.getState().editElement(id, {
    background: { ...background, isBlurred, blurredOpacity },
    // «Restablecer» vuelve a la opacidad con la que se activó.
    barStyle: { blurredOpacity },
  });
};
