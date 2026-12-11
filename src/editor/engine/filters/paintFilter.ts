import { get2dContext } from "../../../lib/canvas";
import type { PhotoFilter, PhotoFilterId, Size } from "../../model/types";
import { isFilterMoving } from "./animatedFilters";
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

/** Dónde se ve el filtro: en el lienzo, mientras se edita, o en la exportación. */
export type FilterTarget = "canvas" | "export";

/** Los píxeles de una imagen Full HD (1920 × 1080). */
const FULL_HD_PIXELS = 1920 * 1080;

/**
 * Cuántos píxeles puede tener como mucho cada filtro en el lienzo mientras
 * se mueve (Infinity = sin tope). Una foto más grande se pinta reducida, con
 * sus proporciones, hasta ese tope, y se estira suavizado: los bordes finos
 * se ven algo más suaves. Una foto más pequeña se pinta entera. Burbujas iba
 * a saltos en un iPhone 15 Pro con fotos grandes. En pausa, en las
 * miniaturas y al exportar, siempre a la resolución completa.
 */
const MOVING_MAX_PIXELS: Record<PhotoFilterId, number> = {
  drawing: Infinity,
  pencil: Infinity,
  retro: Infinity,
  tv: Infinity,
  stainedGlass: Infinity,
  fisheye: Infinity,
  wet: Infinity,
  bubbles: FULL_HD_PIXELS,
};

/**
 * Por cuánto se multiplican el ancho y el alto al pintar (1 = completa): lo
 * justo para no pasar del tope de píxeles.
 */
const resolutionFor = (
  filter: PhotoFilter,
  size: Size,
  target: FilterTarget
) => {
  if (target !== "canvas" || !isFilterMoving(filter)) return 1;
  const pixels = size.width * size.height;
  return Math.min(1, Math.sqrt(MOVING_MAX_PIXELS[filter.id] / pixels));
};

const paintFiltered = (
  ctx: CanvasRenderingContext2D,
  filter: PhotoFilter,
  photo: FilterPhoto,
  size: Size,
  seconds: number,
  purpose: FilterPurpose,
  resolution = 1
) => {
  const time = filter.pausedAt ?? seconds;
  const paintedSize = {
    width: size.width * resolution,
    height: size.height * resolution,
  };
  const painted = paintFilterWithWebGl(
    photo,
    filter,
    paintedSize,
    time,
    purpose
  );
  // Sin WebGL, la foto tal cual: la capa no cambia lo que se ve.
  ctx.drawImage(painted ?? photo, 0, 0, size.width, size.height);
};

/**
 * Pinta en `ctx` la foto con el filtro, ocupando `size`. Un filtro animado
 * se pinta como se ve a los `seconds` segundos, salvo si está en pausa: en
 * el segundo en que se pausó. En el lienzo, uno que se mueve puede pintarse
 * con menos resolución (`MOVING_MAX_PIXELS`).
 */
export const paintPhotoFilter = (
  ctx: CanvasRenderingContext2D,
  filter: PhotoFilter,
  photo: FilterPhoto,
  size: Size,
  seconds: number,
  target: FilterTarget
) =>
  paintFiltered(
    ctx,
    filter,
    photo,
    size,
    seconds,
    "document",
    resolutionFor(filter, size, target)
  );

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
