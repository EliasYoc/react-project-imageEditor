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

/** Un fotograma, más o menos: lo que puede variar la posición tras un salto. */
const FRAME_SECONDS = 1 / 30;

/**
 * Desde dónde se reproduce el trozo si el video está en `seconds`: ahí mismo
 * o, si ya terminó, desde su principio.
 */
export const playbackStart = (clip: VideoClip, seconds: number) => {
  const isInside =
    seconds >= clip.start - FRAME_SECONDS &&
    seconds < videoClipEnd(clip) - FRAME_SECONDS;
  return isInside ? seconds : clip.start;
};

/** Los dos dejan el video igual (`null` es el video sin tocar). */
export const isSameVideoClip = (a: VideoClip | null, b: VideoClip | null) =>
  a === b ||
  (a !== null &&
    b !== null &&
    a.start === b.start &&
    a.length === b.length &&
    a.volume === b.volume);

/** El trozo es todo el video. */
export const isWholeVideo = ({ start, length }: VideoClip, duration: number) =>
  start <= ROUNDING_SECONDS && length >= duration - ROUNDING_SECONDS;

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

/** El trozo empezando en `start`, con el mismo final y al menos 1 s. */
export const trimVideoStart = (clip: VideoClip, start: number): VideoClip => {
  const end = videoClipEnd(clip);
  // Un video de menos de 1 s no se puede recortar: su inicio no se mueve.
  const latest = Math.max(clip.start, end - MIN_VIDEO_CLIP_SECONDS);
  const next = clamp(start, 0, latest);
  return { ...clip, start: next, length: end - next };
};

/** El trozo acabando en `end`, con el mismo inicio y al menos 1 s. */
export const trimVideoEnd = (
  clip: VideoClip,
  end: number,
  duration: number
): VideoClip => {
  const earliest = Math.min(duration, clip.start + MIN_VIDEO_CLIP_SECONDS);
  return { ...clip, length: clamp(end, earliest, duration) - clip.start };
};

/** El mismo trozo empezando en `start`, sin salirse del video. */
export const moveVideoClip = (
  clip: VideoClip,
  start: number,
  duration: number
): VideoClip => ({
  ...clip,
  start: clamp(start, 0, Math.max(0, duration - clip.length)),
});
