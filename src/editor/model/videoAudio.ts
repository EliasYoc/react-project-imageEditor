import type { AudioClip, VideoClip } from "./types";
import { videoClipEnd } from "./videoClip";

/*
 * El audio de un video. El del documento puede pasar de los bordes del trozo
 * del video; el que se oye (`audioInVideo`) nunca. Las asas y la onda cambian
 * el que se oye, y `fillPastClip` da el del documento.
 */

/** Lo mínimo que suena el audio de un video, en segundos. */
export const MIN_VIDEO_AUDIO_SECONDS = 1;

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

/** El segundo del video en el que el audio se calla. */
export const videoAudioEnd = ({ startsAt, length }: AudioClip) =>
  startsAt + length;

/**
 * Por dónde va lo que se oye (`heard`), desde su inicio, en el segundo `second`
 * del video. Antes de entrar es 0, y después de callarse, su final.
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
 * El audio del documento que se oye como `heard` con ese trozo. Si llega a un
 * borde del trozo, sigue por fuera hasta donde den el video y el archivo: al
 * alargar el trozo no queda un hueco sin música.
 */
export const fillPastClip = (
  heard: AudioClip,
  { clip, videoDuration }: VideoRange
): AudioClip => {
  const end = videoAudioEnd(heard);
  const reachesStart = heard.startsAt <= clip.start + ROUNDING_SECONDS;
  const reachesEnd = end >= videoClipEnd(clip) - ROUNDING_SECONDS;
  const before = reachesStart ? Math.min(heard.start, heard.startsAt) : 0;
  const after = reachesEnd
    ? Math.min(heard.duration - heard.start - heard.length, videoDuration - end)
    : 0;
  return {
    ...heard,
    start: heard.start - before,
    startsAt: heard.startsAt - before,
    length: before + heard.length + Math.max(0, after),
  };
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
      startsAt: range.clip.start,
      length: Math.min(audio.duration - start, range.clip.length),
    },
    range
  );

/** Suenan igual y en el mismo momento del video, salvo el volumen. */
export const isSameSound = (a: AudioClip, b: AudioClip) =>
  a.file === b.file &&
  a.start === b.start &&
  a.length === b.length &&
  a.startsAt === b.startsAt;

/**
 * El audio entrando en el segundo `second` del video y callándose donde
 * estaba: la música que suena con cada imagen no cambia. Suena al menos 1 s.
 */
export const trimAudioStart = (
  heard: AudioClip,
  clip: VideoClip,
  second: number
): AudioClip => {
  // Antes de ahí ya no hay más archivo.
  const earliest = Math.max(clip.start, heard.startsAt - heard.start);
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

/** El audio callándose en el segundo `second` del video. Suena al menos 1 s. */
export const trimAudioEnd = (
  heard: AudioClip,
  clip: VideoClip,
  second: number
): AudioClip => {
  const latest = Math.min(
    videoClipEnd(clip),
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
          clip.start,
          videoClipEnd(clip) - heard.length
        ),
      }
    : {
        ...heard,
        start: clamp(heard.start - seconds, 0, heard.duration - heard.length),
      };

/**
 * El audio tal como suena con el trozo `clip` del video: lo que queda fuera
 * del trozo no suena. El del documento no cambia, así que al alargar el video
 * vuelve entero. Si el trozo se aleja tanto que no lo tocaría, el audio se
 * pega a su borde más cercano: siempre se oye algo.
 */
export const audioInVideo = (audio: AudioClip, clip: VideoClip): AudioClip => {
  const end = videoClipEnd(clip);
  const heard = Math.min(MIN_VIDEO_AUDIO_SECONDS, audio.length, clip.length);
  const placedAt = clamp(
    audio.startsAt,
    clip.start + heard - audio.length,
    end - heard
  );
  const startsAt = Math.max(placedAt, clip.start);
  return {
    ...audio,
    startsAt,
    start: audio.start + startsAt - placedAt,
    length: Math.min(placedAt + audio.length, end) - startsAt,
  };
};
