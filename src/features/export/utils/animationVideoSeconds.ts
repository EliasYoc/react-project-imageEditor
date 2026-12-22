import type { AudioClip } from "../../../editor/model/types";
import { ANIMATION_VIDEO_SECONDS } from "../constants/animationVideo";

/**
 * Lo que dura el video de un lienzo o una foto: lo que el trozo del audio
 * o, sin audio, `ANIMATION_VIDEO_SECONDS`.
 */
export const animationVideoSeconds = (audio: AudioClip | null) =>
  audio?.length ?? ANIMATION_VIDEO_SECONDS;
