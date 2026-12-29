import type { PhotoCrop, Point, Size } from "../../../editor/model/types";
import { croppedSquare } from "../../../editor/elements/photoFrame/framePhotos";

/** Menos de esto (en píxeles de la foto) no es sitio para moverla. */
const MIN_ROOM = 0.5;

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

/**
 * El recorte tras arrastrar la foto `delta` píxeles de pantalla dentro de un
 * marco en el que mide `shownSide`. La foto sigue al dedo: hacia la derecha
 * enseña lo que tiene a la izquierda. Si en un eje no sobra foto, no se mueve.
 */
export const movedCrop = (
  crop: PhotoCrop,
  photo: Size,
  shownSide: number,
  delta: Point
): PhotoCrop => {
  const { side } = croppedSquare(photo, crop);
  const photoPixels = side / shownSide;
  const move = (position: number, room: number, distance: number) =>
    room > MIN_ROOM
      ? clamp01(position - (distance * photoPixels) / room)
      : position;
  return {
    ...crop,
    x: move(crop.x, photo.width - side, delta.x),
    y: move(crop.y, photo.height - side, delta.y),
  };
};
