import { toast } from "../../../components/ui/Toast";
import {
  hasVisibleBlur,
  type TextBackground,
  type TextElement,
} from "../../../editor/model/types";
import { editorStore } from "../../../editor/store/editorStore";
import {
  BLUR_HIDDEN_MESSAGE,
  BLUR_NEEDS_BOX_MESSAGE,
  BLUR_NOT_WITH_GOOEY_MESSAGE,
} from "../constants/boxBlur";

/** Por qué no se puede usar «Fondo desenfocado» en esa caja; null si se puede. */
export const boxBlurObstacle = ({ isEnabled, isGooey }: TextBackground) => {
  if (!isEnabled) return BLUR_NEEDS_BOX_MESSAGE;
  return isGooey ? BLUR_NOT_WITH_GOOEY_MESSAGE : null;
};

/**
 * Activa o quita «Fondo desenfocado», en la barra y en «Fuente y estilo». Si
 * al activarlo no se va a ver, porque el color de la caja es opaco, avisa.
 */
export const setBoxBlur = (
  { id, background }: Pick<TextElement, "id" | "background">,
  isBlurred: boolean
) => {
  const next = { ...background, isBlurred };
  editorStore.getState().editElement(id, { background: next });
  if (isBlurred && !hasVisibleBlur(next)) toast.success(BLUR_HIDDEN_MESSAGE);
};
