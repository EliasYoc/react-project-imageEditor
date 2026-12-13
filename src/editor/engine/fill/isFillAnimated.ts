import type { Fill } from "../../model/types";
import { isFilterMoving } from "../filters/animatedFilters";

/**
 * La capa de color cambia con el tiempo: un degradado de manchas animado o
 * un filtro de foto animado sin pausa.
 * Va sola en su archivo: los selectores están en el bundle del inicio y no
 * deben arrastrar el movimiento de las manchas (`meshMotion.ts`).
 */
export const isFillAnimated = (fill: Fill | null) => {
  if (fill?.kind === "mesh") return fill.mesh.motion.isAnimated;
  if (fill?.kind === "filter") return isFilterMoving(fill.filter);
  return false;
};
