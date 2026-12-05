import { useMemo } from "react";
import { copyPhotoForFilter } from "../../../editor/engine/filters/filterWebGl";
import { fitToMaxSide } from "../../../lib/helper";
import { THUMBNAIL_SIDE } from "../constants/filters";

/**
 * Una copia pequeña de la foto para las miniaturas de los filtros: filtrar
 * la foto entera para verla en 70 px sería pintar mucho para nada. Se hace
 * una vez por foto.
 */
export const useThumbnailPhoto = (photo: HTMLCanvasElement) =>
  useMemo(() => {
    const isBig = Math.max(photo.width, photo.height) > THUMBNAIL_SIDE;
    const size = isBig ? fitToMaxSide(photo, THUMBNAIL_SIDE) : photo;
    return copyPhotoForFilter(photo, size);
  }, [photo]);
