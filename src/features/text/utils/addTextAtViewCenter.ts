import { defaultFontSize } from "../../../editor/model/factories";
import {
  documentPointAtViewCenter,
  documentSizeInView,
} from "../../../editor/stage/viewStore";
import { editorStore } from "../../../editor/store/editorStore";

/**
 * Crea un texto y abre el editor para escribirlo. La posición de partida es
 * el centro de lo que se ve, pero no cuenta: al terminar de escribir, el texto
 * se queda donde estaba el editor (ver `newTextPosition`).
 */
export const addTextAtViewCenter = () => {
  const { addText, startTextEditing, canvasSize } = editorStore.getState();
  const id = addText(
    documentPointAtViewCenter(),
    defaultFontSize(documentSizeInView(), canvasSize)
  );
  startTextEditing(id);
};
