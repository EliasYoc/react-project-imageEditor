import { isTouchDevice } from "../../../lib/isTouchDevice";
import { canUseScratchFiles } from "../../../lib/scratchDirectory";
import { MAX_VIDEO_MINUTES } from "../constants/videoLimits";

export interface VideoLimitContext {
  /** El navegador deja escribir el video exportado en el disco. */
  canWriteToDisk: boolean;
  /** Es un móvil o una tableta. */
  isTouch: boolean;
}

/** Cuántos minutos puede durar un video en este equipo (ver `MAX_VIDEO_MINUTES`). */
export const maxVideoMinutes = ({
  canWriteToDisk,
  isTouch,
}: VideoLimitContext) => {
  if (!canWriteToDisk) return MAX_VIDEO_MINUTES.inMemory;
  return isTouch
    ? MAX_VIDEO_MINUTES.onDiskTouch
    : MAX_VIDEO_MINUTES.onDiskDesktop;
};

/** Lo mismo, preguntándole al navegador. */
export const readMaxVideoMinutes = async () =>
  maxVideoMinutes({
    canWriteToDisk: await canUseScratchFiles(),
    isTouch: isTouchDevice(),
  });
