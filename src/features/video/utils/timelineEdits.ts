import type {
  AudioClip,
  VideoClip,
  VideoSource,
} from "../../../editor/model/types";
import {
  audioInVideo,
  fillPastClip,
  isSameSound,
  videoAudioEnd,
} from "../../../editor/model/videoAudio";
import { videoClipEnd } from "../../../editor/model/videoClip";
import { editorStore } from "../../../editor/store/editorStore";
import { seekVideo } from "../../../lib/seekVideo";

/** El borde que se mueve. */
type Edge = "start" | "end";

/** Cambia el trozo del video y enseña el fotograma del borde que se mueve. */
export const showVideoClip = (
  { element }: VideoSource,
  next: VideoClip,
  edge: Edge
) => {
  element.pause();
  editorStore.getState().setVideoClip(next, `video-${edge}`);
  seekVideo(element, edge === "end" ? videoClipEnd(next) : next.start);
};

/**
 * Cambia el audio del documento para que se oiga `next` con ese trozo del video
 * (ver `audioInVideo`).
 */
const setHeardAudio = (
  { duration }: VideoSource,
  clip: VideoClip,
  next: AudioClip,
  part: Edge | "whole"
) => {
  const state = editorStore.getState();
  // En su tope no cambia nada, y no deja un paso vacío en el historial.
  if (state.audio && !isSameSound(next, audioInVideo(state.audio, clip))) {
    const { start, startsAt, length } = fillPastClip(next, {
      clip,
      videoDuration: duration,
    });
    // Lo demás es lo de ahora: la onda pudo llegar a mitad del arrastre.
    state.setAudio(
      { ...state.audio, start, startsAt, length },
      `audio-${part}`
    );
  }
};

/**
 * Cambia un borde del audio, tal como se oye, y enseña el fotograma en el que
 * entra o se calla.
 */
export const showAudio = (
  video: VideoSource,
  clip: VideoClip,
  next: AudioClip,
  edge: Edge
) => {
  video.element.pause();
  setHeardAudio(video, clip, next, edge);
  seekVideo(
    video.element,
    clip.start + (edge === "end" ? videoAudioEnd(next) : next.startsAt)
  );
};

/**
 * Mueve el audio, tal como se oye, sin mover el video: la canción pasa por
 * debajo de la línea.
 */
export const moveAudio = (
  video: VideoSource,
  clip: VideoClip,
  next: AudioClip
) => {
  video.element.pause();
  setHeardAudio(video, clip, next, "whole");
};
