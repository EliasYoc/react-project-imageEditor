import { loadFramePhoto } from "../../../editor/elements/photoFrame/framePhotos";
import type { CalendarDay, PhotoCrop } from "../../../editor/model/types";
import { objectUrlFor, type ObjectUrl } from "../../images";
import { readPhotoDate } from "./readPhotoDate";

/**
 * Cómo empieza una foto: el cuadrado más grande que cabe. En una vertical, un
 * poco más arriba de la mitad, para no cortar las cabezas.
 */
export const START_CROP: PhotoCrop = { x: 0.5, y: 0.4, zoom: 1 };

export interface OpenedPhoto {
  url: ObjectUrl;
  photoDate: CalendarDay | null;
}

/** Abre una foto y deja listo su recorte. null si no se puede abrir. */
export const openFramePhoto = async (
  file: File
): Promise<OpenedPhoto | null> => {
  let url: ObjectUrl | null = null;
  try {
    url = await objectUrlFor(file);
    const photoDate = await readPhotoDate(file);
    await loadFramePhoto(url.src, START_CROP);
    return { url, photoDate };
  } catch (error) {
    url?.release();
    console.error(error);
    return null;
  }
};
