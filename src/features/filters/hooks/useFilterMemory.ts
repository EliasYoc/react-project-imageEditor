import { useState } from "react";
import { createPhotoFilter } from "../../../editor/engine/filters/definitions";
import type { PhotoFilter, PhotoFilterId } from "../../../editor/model/types";
import { DEFAULT_FILTER_ID } from "../constants/filters";

interface FilterMemory {
  /** El último filtro aplicado: al volver a la pestaña Filtros, se aplica él. */
  last: PhotoFilter;
  /** Lo último de cada filtro, para no perder sus ajustes al cambiar de filtro. */
  byId: Partial<Record<PhotoFilterId, PhotoFilter>>;
}

/**
 * Lo último elegido en la pestaña Filtros mientras el panel Fondo está
 * abierto, como pasa con el color o el degradado: el filtro y los ajustes de
 * cada uno. Va en el panel (no en la pestaña) para sobrevivir a un cambio de
 * pestaña.
 *
 * `current`: el filtro del documento al abrir el panel, si tiene uno.
 */
export const useFilterMemory = (current: PhotoFilter | null) => {
  const [memory, setMemory] = useState<FilterMemory>(() => {
    const last = current ?? createPhotoFilter(DEFAULT_FILTER_ID);
    return { last, byId: { [last.id]: last } };
  });

  const remember = (filter: PhotoFilter) =>
    setMemory(({ byId }) => ({
      last: filter,
      byId: { ...byId, [filter.id]: filter },
    }));

  /** El filtro `id` con sus últimos ajustes (o los de partida). */
  const filterOf = (id: PhotoFilterId) =>
    memory.byId[id] ?? createPhotoFilter(id);

  return { lastFilter: memory.last, remember, filterOf };
};
