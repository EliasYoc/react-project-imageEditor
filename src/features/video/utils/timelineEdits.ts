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
import { selectVideoClip } from "../../../editor/store/selectors";
import { seekVideo } from "../../../lib/seekVideo";

/** Qué se mueve: el inicio, el final o todo entre los dos. */
type EditedPart = "start" | "end" | "whole";

/**
 * Cambia el trozo del video y enseña el fotograma del borde que se mueve.
 * Devuelve de qué segundo es.
 */
export const showVideoClip = (
  { element }: VideoSource,
  next: VideoClip,
  part: EditedPart
) => {
  const seconds = part === "end" ? videoClipEnd(next) : next.start;
  element.pause();
  editorStore.getState().setVideoClip(next, `video-${part}`);
  seekVideo(element, seconds);
  return seconds;
};

/** Cambia el audio del documento para que se oiga `next` (ver `audioInVideo`). */
const setHeardAudio = (
  { duration }: VideoSource,
  next: AudioClip,
  part: EditedPart
) => {
  const state = editorStore.getState();
  const clip = selectVideoClip(state);
  // En su tope no cambia nada, y no deja un paso vacío en el historial.
  if (
    state.audio &&
    clip &&
    !isSameSound(next, audioInVideo(state.audio, clip))
  ) {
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
 * entra o se calla. Devuelve de qué segundo es.
 */
export const showAudio = (
  video: VideoSource,
  next: AudioClip,
  edge: "start" | "end"
) => {
  const seconds = edge === "end" ? videoAudioEnd(next) : next.startsAt;
  video.element.pause();
  setHeardAudio(video, next, edge);
  seekVideo(video.element, seconds);
  return seconds;
};

/**
 * Mueve el audio, tal como se oye, sin mover el video: la canción pasa por
 * debajo de la línea. Devuelve el segundo en el que sigue el video.
 */
export const moveAudio = (video: VideoSource, next: AudioClip) => {
  video.element.pause();
  setHeardAudio(video, next, "whole");
  return video.element.currentTime;
};
