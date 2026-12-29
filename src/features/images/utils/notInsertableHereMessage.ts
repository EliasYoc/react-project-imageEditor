import { editorStore } from "../../../editor/store/editorStore";
import {
  selectHasPhoto,
  selectHasVideo,
} from "../../../editor/store/selectors";
import {
  notInsertableMessage,
  type InsertTarget,
} from "../constants/insertableFiles";

/** Sobre qué fondo se inserta ahora: un video, una foto o un lienzo en blanco. */
const currentInsertTarget = (): InsertTarget => {
  const state = editorStore.getState();
  if (selectHasVideo(state)) return "video";
  if (selectHasPhoto(state)) return "photo";
  return "canvas";
};

/** El aviso de que un archivo no se puede insertar en el documento de ahora. */
export const notInsertableHereMessage = (fileName: string) =>
  notInsertableMessage(fileName, currentInsertTarget());
