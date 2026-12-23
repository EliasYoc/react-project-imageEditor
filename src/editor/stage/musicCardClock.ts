import type { AudioClip } from "../model/types";
import { currentAnimationTime } from "./animationClock";

/** Dónde suena el audio ahora, en segundos del archivo (null si no suena). */
type PlaybackPosition = () => number | null;

let playbackPosition: PlaybackPosition | null = null;

/**
 * Mientras suena el audio (en su panel o con la píldora), la tarjeta de la
 * canción va al compás de lo que se oye. Devuelve cómo dejar de seguirlo.
 */
export const followAudioPlayback = (position: PlaybackPosition) => {
  playbackPosition = position;
  return () => {
    if (playbackPosition === position) playbackPosition = null;
  };
};

/**
 * El segundo del trozo (desde su inicio) que muestra la tarjeta en el
 * lienzo: el que suena o, si no suena, el reloj de las animaciones, que
 * recorre el trozo una y otra vez.
 */
export const musicCardSeconds = (clip: Pick<AudioClip, "start" | "length">) => {
  const playing = playbackPosition?.() ?? null;
  if (playing !== null) {
    return Math.min(clip.length, Math.max(0, playing - clip.start));
  }
  return currentAnimationTime(null) % clip.length;
};
