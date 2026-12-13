import type { PhotoFilter } from "../../../editor/model/types";
import { currentAnimationTime } from "../../../editor/stage/animationClock";

/**
 * El filtro en pausa, quieto en el segundo de ahora, o en marcha otra vez.
 * Una foto no tiene video: la hora es la del reloj de las animaciones.
 */
export const togglePaused = (filter: PhotoFilter): PhotoFilter => ({
  ...filter,
  pausedAt: filter.pausedAt === null ? currentAnimationTime(null) : null,
});
