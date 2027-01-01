import type { AudioClip, VideoClip, VideoSource } from "../model/types";
import { audioInVideo, heardSecondsAt } from "../model/videoAudio";
import { currentAnimationTime } from "./animationClock";
import { audioPlaybackSeconds } from "./audioPlaybackClock";

/** Lo que muestra la tarjeta de la canción: qué audio, y por dónde va. */
export interface MusicCardTrack {
  audio: AudioClip;
  /** El segundo del trozo que muestra en el segundo `seconds` del documento. */
  secondsAt: (seconds: number) => number;
}

/**
 * En una foto o un lienzo, el trozo del audio, una vuelta tras otra. En un
 * video (`clip`), lo que se oye en él: la tarjeta avanza mientras suena, y
 * antes y después se queda quieta.
 */
export const musicCardTrack = (
  audio: AudioClip,
  clip: VideoClip | null
): MusicCardTrack => {
  if (!clip) return { audio, secondsAt: (seconds) => seconds % audio.length };
  const heard = audioInVideo(audio, clip);
  return {
    audio: heard,
    secondsAt: (seconds) => heardSecondsAt(heard, clip.start + seconds),
  };
};

/**
 * El segundo del trozo (desde su inicio) que muestra la tarjeta en el lienzo:
 * el que suena o, si no, el del reloj de las animaciones, que con un video es
 * el suyo.
 */
export const musicCardSeconds = (
  { audio, secondsAt }: MusicCardTrack,
  video: VideoSource | null
) => {
  const playing = video ? null : audioPlaybackSeconds();
  if (playing !== null) return Math.min(audio.length, playing);
  return secondsAt(currentAnimationTime(video));
};
