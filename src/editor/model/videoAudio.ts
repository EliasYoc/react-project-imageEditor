import type { AudioClip, VideoClip } from "./types";
import { videoClipEnd } from "./videoClip";

/** Lo mínimo que suena el audio de un video, en segundos. */
export const MIN_VIDEO_AUDIO_SECONDS = 1;

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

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
