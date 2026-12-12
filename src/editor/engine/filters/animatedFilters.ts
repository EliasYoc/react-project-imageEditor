import type { PhotoFilter, PhotoFilterId } from "../../model/types";

/**
 * Qué filtros cambian con el tiempo. Va solo en su archivo: lo usa
 * `isFillAnimated`, que está en el bundle del inicio, y no debe arrastrar el
 * catálogo de los filtros (sus textos) ni el shader.
 */
const IS_ANIMATED: Record<PhotoFilterId, boolean> = {
  drawing: false,
  pencil: false,
  retro: false,
  tv: true,
  stainedGlass: true,
  fisheye: false,
  wet: true,
  bubbles: true,
  bokeh: true,
  rain: true,
  clouds: true,
};

export const isAnimatedFilter = (id: PhotoFilterId) => IS_ANIMATED[id];

/** El filtro se mueve: es de los animados y no está en pausa. */
export const isFilterMoving = (filter: PhotoFilter) =>
  isAnimatedFilter(filter.id) && filter.pausedAt === null;
