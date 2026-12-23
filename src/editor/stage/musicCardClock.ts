import type { AudioClip } from "../model/types";
import { currentAnimationTime } from "./animationClock";

/** Por dónde va el sonido, en segundos desde el inicio del trozo (null si no suena). */
type PlaybackPosition = () => number | null;

let playbackPosition: PlaybackPosition | null = null;

/**
 * Mientras suena el audio (en su panel o con la píldora), la tarjeta de la
 * canción va al compás de lo que se oye: `position` dice por dónde va.
 */
export const followAudioPlayback = (position: PlaybackPosition) => {
  playbackPosition = position;
};

/**
 * El segundo del trozo (desde su inicio) que muestra la tarjeta en el
 * lienzo: el que suena o, si no suena, el reloj de las animaciones, que
 * recorre el trozo una y otra vez.
 */
export const musicCardSeconds = (clip: Pick<AudioClip, "length">) => {
  const playing = playbackPosition?.() ?? null;
  if (playing !== null) return Math.min(clip.length, playing);
  return currentAnimationTime(null) % clip.length;
};
