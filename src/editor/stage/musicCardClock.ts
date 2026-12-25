import type { AudioClip } from "../model/types";
import { currentAnimationTime } from "./animationClock";
import { audioPlaybackSeconds } from "./audioPlaybackClock";

/**
 * El segundo del trozo (desde su inicio) que muestra la tarjeta en el
 * lienzo: el que suena o, si no suena, el reloj de las animaciones, que
 * recorre el trozo una y otra vez.
 */
export const musicCardSeconds = (clip: Pick<AudioClip, "length">) => {
  const playing = audioPlaybackSeconds();
  if (playing !== null) return Math.min(clip.length, playing);
  return currentAnimationTime(null) % clip.length;
};
