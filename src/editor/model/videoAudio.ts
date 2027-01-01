import type { AudioClip, VideoClip } from "./types";
import { videoClipEnd } from "./videoClip";

/** Lo mínimo que suena el audio de un video, en segundos. */
export const MIN_VIDEO_AUDIO_SECONDS = 1;

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

/**
 * El audio recién elegido: el trozo `clip` del video empieza con el segundo
 * `start` del archivo. También llena lo que pueda del resto del video, para
 * que al alargar el trozo la música siga.
 */
export const fillVideo = (
  audio: AudioClip,
  start: number,
  { clip, videoDuration }: { clip: VideoClip; videoDuration: number }
): AudioClip => {
  const before = Math.min(start, clip.start);
  const startsAt = clip.start - before;
  return {
    ...audio,
    start: start - before,
    startsAt,
    length: Math.min(
      audio.duration - (start - before),
      videoDuration - startsAt
    ),
  };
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
