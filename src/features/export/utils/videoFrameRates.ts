import { HIGH_FRAME_RATE, LOW_FRAME_RATE } from "../constants/frameRates";

/**
 * Los fps del original, como se muestran: los móviles graban a 29,97 o 59,94
 * fps, que salen como 30 y 60.
 */
const roundFrameRate = (sourceFrameRate: number) =>
  Math.max(1, Math.round(sourceFrameRate));

/**
 * Los fps que se pueden elegir al exportar un video abierto, de menos a más:
 * 30 y 60, pero ninguna opción pasa de los fps del original (la que pasaría
 * es la del original). Subir de fps no hace un video más fluido: repite
 * fotogramas y, si no encajan (de 40 a 60), el movimiento da tirones. Con 30
 * fps o menos queda una sola opción, la del original.
 */
export const videoFrameRates = (sourceFrameRate: number): number[] => {
  const original = roundFrameRate(sourceFrameRate);
  if (original <= LOW_FRAME_RATE) return [original];
  return [LOW_FRAME_RATE, Math.min(original, HIGH_FRAME_RATE)];
};

/**
 * Los fps con que se codifica el video si se eligió `frameRate` (una de
 * `videoFrameRates`), o null si es la opción del original: entonces sus
 * fotogramas salen tal cual, también si su ritmo es variable.
 */
export const videoOutputFrameRate = (
  frameRate: number,
  sourceFrameRate: number
): number | null =>
  frameRate >= roundFrameRate(sourceFrameRate) ? null : frameRate;
