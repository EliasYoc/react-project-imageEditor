import type { VideoClip } from "./types";

/** El trozo más corto que se puede dejar de un video, en segundos. */
export const MIN_VIDEO_CLIP_SECONDS = 1;

/**
 * Medio milisegundo: el trozo puede venir de un arrastre y no dar justo la
 * duración por los decimales.
 */
const ROUNDING_SECONDS = 0.0005;

/** Un video sin tocar: entero y a todo volumen. */
export const untouchedVideoClip = (duration: number): VideoClip => ({
  start: 0,
  length: duration,
  volume: 1,
});

/** El segundo del video en el que acaba el trozo. */
export const videoClipEnd = ({ start, length }: VideoClip) => start + length;

/** El trozo es todo el video. */
export const isWholeVideo = ({ start, length }: VideoClip, duration: number) =>
  start <= ROUNDING_SECONDS && length >= duration - ROUNDING_SECONDS;
