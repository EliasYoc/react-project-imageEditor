import { cropFrameDraft } from "../../../editor/elements/photoFrame/framePhotos";
import type { PhotoCrop, PhotoFrameElement } from "../../../editor/model/types";
import { editorStore } from "../../../editor/store/editorStore";

/** Un arrastre de la foto, o del slider, es un solo paso del historial. */
const CROP_MERGE_KEY = "photo-frame-crop";

/** Cambia qué parte de la foto se ve, sin esperar a recortar la original. */
export const editFrameCrop = (frame: PhotoFrameElement, crop: PhotoCrop) => {
  const { x, y, zoom } = frame.crop;
  if (crop.x === x && crop.y === y && crop.zoom === zoom) return;
  cropFrameDraft(frame.src, crop);
  editorStore.getState().editElement(frame.id, { crop }, CROP_MERGE_KEY);
};
