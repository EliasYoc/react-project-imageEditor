import type { PhotoFilterId } from "../../../editor/model/types";

/** El filtro que se aplica la primera vez que se entra en la pestaña Filtros. */
export const DEFAULT_FILTER_ID: PhotoFilterId = "drawing";

/**
 * Lado mayor, en píxeles, de la copia de la foto con la que se pintan las
 * miniaturas: unas tres veces lo que mide la tarjeta en pantalla.
 */
export const THUMBNAIL_SIDE = 240;

/** El aviso cuando el navegador no puede pintar los filtros. */
export const NO_WEBGL_MESSAGE =
  "Tu navegador no tiene WebGL activado, así que los filtros no pueden dibujarse.";
