import type { Size } from "../../../editor/model/types";

/**
 * El principio de la descripción de un diálogo de exportar video: «Se guarda
 * en MP4 a 1280 × 720 px y 30 fps» (sin los fps si aún no se saben).
 */
export const describeVideoFile = (
  { width, height }: Size,
  frameRate: number | null
) =>
  `Se guarda en MP4 a ${width} × ${height} px` +
  (frameRate === null ? "" : ` y ${frameRate} fps`);
