import type { GridSize } from "../../../app/uiStore";

/**
 * Los tamaños de la cuadrícula: cuántos cuadros caben en el lado corto del
 * documento. Pares, para que una línea pase por el centro y otra caiga justo
 * en el borde.
 */
export const GRID_SIZES: Record<GridSize, { label: string; cells: number }> = {
  large: { label: "Grande", cells: 4 },
  medium: { label: "Mediana", cells: 8 },
  small: { label: "Pequeña", cells: 12 },
};

export const GRID_SIZE_ITEMS = (Object.keys(GRID_SIZES) as GridSize[]).map(
  (value) => ({ value, label: GRID_SIZES[value].label })
);
