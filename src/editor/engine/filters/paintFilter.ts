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

/**
 * La resolución con que se pinta cada filtro en el lienzo mientras se mueve
 * (1 = la del documento). Con 0,5 se pinta a la mitad de ancho y de alto (4
 * veces menos píxeles) y se estira suavizado: los bordes finos se ven algo
 * más suaves. Burbujas iba a saltos en un iPhone 15 Pro. En pausa, en las
 * miniaturas y al exportar, siempre a la resolución completa.
 */
const MOVING_RESOLUTION: Record<PhotoFilterId, number> = {
  drawing: 1,
  pencil: 1,
  retro: 1,
  tv: 1,
  stainedGlass: 1,
  fisheye: 1,
  wet: 1,
  bubbles: 0.5,
};

const resolutionFor = (filter: PhotoFilter, target: FilterTarget) =>
  target === "canvas" && isFilterMoving(filter)
    ? MOVING_RESOLUTION[filter.id]
    : 1;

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
 * con menos resolución (`MOVING_RESOLUTION`).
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
    resolutionFor(filter, target)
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
