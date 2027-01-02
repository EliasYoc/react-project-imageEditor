import type { AudioClip, VideoClip } from "./types";

/*
 * El audio de un video. Su tiempo (`startsAt`) cuenta desde el principio del
 * trozo del video, no del archivo. El del documento puede pasar del final del
 * trozo; el que se oye (`audioInVideo`), no. Las asas y la onda cambian el que
 * se oye, y `fillPastClip` da el del documento.
 */

/** Lo mínimo que suena el audio de un video, en segundos. */
export const MIN_VIDEO_AUDIO_SECONDS = 1;

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

/** El segundo del trozo del video en el que el audio se calla. */
export const videoAudioEnd = ({ startsAt, length }: AudioClip) =>
  startsAt + length;

/**
 * Por dónde va lo que se oye (`heard`), desde su inicio, en el segundo `second`
 * del trozo del video. Antes de entrar es 0, y después de callarse, su final.
 */
export const heardSecondsAt = (heard: AudioClip, second: number) =>
  clamp(second - heard.startsAt, 0, heard.length);

/** Medio milisegundo: un arrastre no da justo el borde, por los decimales. */
const ROUNDING_SECONDS = 0.0005;

interface VideoRange {
  /** El trozo del video. */
  clip: VideoClip;
  videoDuration: number;
}

/**
 * El audio del documento que se oye como `heard` con ese trozo. Si llega al
 * final del trozo, sigue por fuera hasta donde den el video y el archivo: al
 * alargar el trozo no queda un hueco sin música.
 */
export const fillPastClip = (
  heard: AudioClip,
  { clip, videoDuration }: VideoRange
): AudioClip => {
  const end = videoAudioEnd(heard);
  if (end < clip.length - ROUNDING_SECONDS) return heard;
  const after = Math.min(
    heard.duration - heard.start - heard.length,
    videoDuration - end
  );
  return { ...heard, length: heard.length + Math.max(0, after) };
};

/**
 * El audio recién elegido: suena en todo el trozo del video, desde el segundo
 * `start` del archivo y hasta donde llegue.
 */
export const fillVideo = (
  audio: AudioClip,
  start: number,
  range: VideoRange
): AudioClip =>
  fillPastClip(
    {
      ...audio,
      start,
      startsAt: 0,
      length: Math.min(audio.duration - start, range.clip.length),
    },
    range
  );

/** Suenan igual y en el mismo momento del trozo, salvo el volumen. */
export const isSameSound = (a: AudioClip, b: AudioClip) =>
  a.file === b.file &&
  a.start === b.start &&
  a.length === b.length &&
  a.startsAt === b.startsAt;

/**
 * El audio entrando en el segundo `second` del trozo del video y callándose
 * donde estaba: la música que suena con cada imagen no cambia. Suena al menos
 * 1 s.
 */
export const trimAudioStart = (heard: AudioClip, second: number): AudioClip => {
  // Antes de ahí ya no hay más archivo.
  const earliest = Math.max(0, heard.startsAt - heard.start);
  const latest = Math.max(
    heard.startsAt,
    videoAudioEnd(heard) - MIN_VIDEO_AUDIO_SECONDS
  );
  const startsAt = clamp(second, earliest, latest);
  const moved = startsAt - heard.startsAt;
  return {
    ...heard,
    startsAt,
    start: heard.start + moved,
    length: heard.length - moved,
  };
};

/** El audio callándose en el segundo `second` del trozo. Suena al menos 1 s. */
export const trimAudioEnd = (
  heard: AudioClip,
  clip: VideoClip,
  second: number
): AudioClip => {
  const latest = Math.min(
    clip.length,
    heard.startsAt + heard.duration - heard.start
  );
  const earliest = Math.min(latest, heard.startsAt + MIN_VIDEO_AUDIO_SECONDS);
  return { ...heard, length: clamp(second, earliest, latest) - heard.startsAt };
};

/**
 * Un audio más corto que el trozo del video: se mueve entero a otro momento.
 * De uno más largo se elige qué parte suena.
 */
export const isShorterThanClip = (audio: AudioClip, clip: VideoClip) =>
  audio.duration < clip.length;

/**
 * La onda arrastrada `seconds` hacia la derecha, entre las mismas asas: suena
 * otra parte del archivo. Un audio corto se mueve con sus asas.
 */
export const slideAudio = (
  heard: AudioClip,
  clip: VideoClip,
  seconds: number
): AudioClip =>
  isShorterThanClip(heard, clip)
    ? {
        ...heard,
        startsAt: clamp(
          heard.startsAt + seconds,
          0,
          clip.length - heard.length
        ),
      }
    : {
        ...heard,
        start: clamp(heard.start - seconds, 0, heard.duration - heard.length),
      };

/**
 * El audio tal como suena con el trozo `clip` del video: se calla donde acaba
 * el trozo. El del documento no cambia, así que al alargar el video vuelve
 * entero. Si entraba después de ese final, se adelanta: siempre se oye algo.
 */
export const audioInVideo = (audio: AudioClip, clip: VideoClip): AudioClip => {
  const shortest = Math.min(MIN_VIDEO_AUDIO_SECONDS, audio.length, clip.length);
  const startsAt = Math.min(audio.startsAt, clip.length - shortest);
  return {
    ...audio,
    startsAt,
    length: Math.min(audio.length, clip.length - startsAt),
  };
};
