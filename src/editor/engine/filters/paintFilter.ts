import { get2dContext } from "../../../lib/canvas";
import type { PhotoFilter, Size } from "../../model/types";
import {
  paintFilterWithWebGl,
  type FilterPhoto,
  type FilterPurpose,
} from "./filterWebGl";

/**
 * El segundo de la animación que muestran las miniaturas de los filtros
 * animados (el del ejemplo: ya se ven las ondas y los cortes).
 */
export const THUMBNAIL_SECONDS = 2.3;

const paintFiltered = (
  ctx: CanvasRenderingContext2D,
  filter: PhotoFilter,
  photo: FilterPhoto,
  size: Size,
  seconds: number,
  purpose: FilterPurpose
) => {
  const time = filter.pausedAt ?? seconds;
  const painted = paintFilterWithWebGl(photo, filter, size, time, purpose);
  // Sin WebGL, la foto tal cual: la capa no cambia lo que se ve.
  ctx.drawImage(painted ?? photo, 0, 0, size.width, size.height);
};

/**
 * Pinta en `ctx` la foto con el filtro, ocupando `size`. Un filtro animado
 * se pinta como se ve a los `seconds` segundos, salvo si está en pausa: en
 * el segundo en que se pausó.
 */
export const paintPhotoFilter = (
  ctx: CanvasRenderingContext2D,
  filter: PhotoFilter,
  photo: FilterPhoto,
  size: Size,
  seconds: number
) => paintFiltered(ctx, filter, photo, size, seconds, "document");

/**
 * Pinta en `canvas`, entero, la miniatura de un filtro en el panel: como
 * `paintPhotoFilter`, con una copia pequeña de la foto y, si se anima, en
 * `THUMBNAIL_SECONDS`.
 */
export const paintFilterThumbnail = (
  canvas: HTMLCanvasElement,
  filter: PhotoFilter,
  photo: FilterPhoto
) =>
  paintFiltered(
    get2dContext(canvas),
    filter,
    photo,
    canvas,
    THUMBNAIL_SECONDS,
    "thumbnail"
  );
