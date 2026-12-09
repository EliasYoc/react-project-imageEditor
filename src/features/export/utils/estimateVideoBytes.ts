import type { Size } from "../../../editor/model/types";

/**
 * Lo que ocupa por segundo la imagen del MP4 en Full HD: la calidad "high"
 * de mediabunny en H.264 da unos 6,1 Mbit/s (su `computeVideoBitrate`).
 */
const FULL_HD_VIDEO_BITS_PER_SECOND = 6_200_000;
const FULL_HD_PIXELS = 1920 * 1080;
/** El sonido, que se copia del original: casi nunca pasa de esto. */
const AUDIO_BITS_PER_SECOND = 320_000;
/** El codificador puede pasarse de la media, y el archivo lleva su índice. */
const SAFETY_MARGIN = 1.5;

/**
 * Cuánto ocupará, como mucho, el MP4 de un video de `seconds` segundos a
 * ese tamaño: lo que hace falta libre en el disco para exportarlo.
 */
export const estimateVideoBytes = (
  { width, height }: Size,
  seconds: number
) => {
  // mediabunny sube la calidad casi en proporción a los píxeles (^0,95).
  const videoBits =
    FULL_HD_VIDEO_BITS_PER_SECOND * ((width * height) / FULL_HD_PIXELS) ** 0.95;
  const bytesPerSecond = (videoBits + AUDIO_BITS_PER_SECOND) / 8;
  return Math.ceil(bytesPerSecond * seconds * SAFETY_MARGIN);
};
