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
 * Con una foto grande, en el lienzo y mientras se mueve, el filtro se pinta
 * al 40 % de ancho y de alto (unas 6 veces menos píxeles) y se estira
 * suavizado: los bordes finos se ven algo más suaves. Con la mitad, Burbujas
 * aún iba algo lento en un iPhone 15 Pro.
 */
const MOVING_RESOLUTION = 0.4;

/**
 * A partir de cuántos píxeles de foto se reduce cada filtro mientras se
 * mueve (Infinity = nunca): una foto con más píxeles se pinta a
 * `MOVING_RESOLUTION`; una con estos o menos, entera. Burbujas iba a saltos
 * en un iPhone 15 Pro con fotos grandes, y en un móvil de gama baja
 * (Oukitel) todos los animados menos Burbujas iban lentos. En pausa, en las
 * miniaturas y al exportar, siempre a la resolución completa. Los que no se
 * animan nunca se mueven: su fila no cambia nada.
 */
const MOVING_REDUCE_ABOVE_PIXELS: Record<PhotoFilterId, number> = {
  drawing: Infinity,
  pencil: Infinity,
  retro: Infinity,
  tv: FULL_HD_PIXELS,
  stainedGlass: FULL_HD_PIXELS,
  fisheye: Infinity,
  wet: FULL_HD_PIXELS,
  bubbles: FULL_HD_PIXELS,
  bokeh: FULL_HD_PIXELS,
  rain: FULL_HD_PIXELS,
  clouds: FULL_HD_PIXELS,
};

/** Por cuánto se multiplican el ancho y el alto al pintar (1 = completa). */
const resolutionFor = (
  filter: PhotoFilter,
  size: Size,
  target: FilterTarget
) => {
  if (target !== "canvas" || !isFilterMoving(filter)) return 1;
  const isBigPhoto =
    size.width * size.height > MOVING_REDUCE_ABOVE_PIXELS[filter.id];
  return isBigPhoto ? MOVING_RESOLUTION : 1;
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
 * con menos resolución (`MOVING_REDUCE_ABOVE_PIXELS`).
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
