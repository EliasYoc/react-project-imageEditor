import { toast } from "../../../components/ui/Toast";
import { editorStore } from "../../../editor/store/editorStore";
import { selectEditingPhotoFrame } from "../../../editor/store/selectors";
import { IMAGE_OPEN_ERROR_MESSAGE } from "../../../lib/messages";
import { openFramePhoto, START_CROP } from "./openFramePhoto";

/**
 * «Cambiar foto»: otra foto en el marco que se edita, con su título, su diseño
 * y su color. El recorte y la fecha son los de la foto nueva.
 */
export const changeFramePhoto = async (file: File) => {
  const frame = selectEditingPhotoFrame(editorStore.getState());
  if (!frame) return;
  const opened = await openFramePhoto(file);
  if (!opened) {
    toast.error(IMAGE_OPEN_ERROR_MESSAGE);
    return;
  }
  const { url, photoDate } = opened;
  editorStore.getState().editElement(frame.id, {
    src: url.src,
    crop: START_CROP,
    photoDate,
    customDate: null,
  });
  url.keep();
};
