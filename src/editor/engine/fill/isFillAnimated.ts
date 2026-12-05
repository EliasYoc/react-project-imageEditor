import type { Fill } from "../../model/types";

/**
 * La capa de color es un degradado de manchas animado: cambia con el tiempo.
 * Va sola en su archivo: los selectores están en el bundle del inicio y no
 * deben arrastrar el movimiento de las manchas (`meshMotion.ts`).
 */
export const isFillAnimated = (fill: Fill | null) =>
  fill?.kind === "mesh" && fill.mesh.motion.isAnimated;
