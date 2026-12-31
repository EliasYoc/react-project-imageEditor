import { playbackStart } from "../../../editor/stage/videoClipPlayback";
import { editorStore } from "../../../editor/store/editorStore";
import { selectVideo, selectVideoClip } from "../../../editor/store/selectors";
import { seekVideoNow } from "../../../lib/seekVideo";

/**
 * Reproduce el video del documento desde donde está o, si está al final de su
 * trozo, desde el principio.
 */
export const playVideo = (video: HTMLVideoElement) => {
  const clip = selectVideoClip(editorStore.getState());
  if (clip) {
    const start = playbackStart(clip, video.currentTime);
    if (start !== video.currentTime) seekVideoNow(video, start);
  }
  // `play` falla si el navegador no deja reproducir (p. ej. sin un toque del
  // usuario): el video se queda en pausa, que es lo que se ve.
  void video.play().catch(() => {});
};

/** Reproduce el video si está parado y lo pausa si está en marcha. */
export const togglePlayback = (video: HTMLVideoElement) => {
  if (video.paused || video.ended) playVideo(video);
  else video.pause();
};

/** Reproduce o pausa el video del documento. Sin un video, no hace nada. */
export const toggleDocumentPlayback = () => {
  const video = selectVideo(editorStore.getState());
  if (video) togglePlayback(video.element);
};

/** Silencia el video o le devuelve el sonido. */
export const toggleMuted = (video: HTMLVideoElement) => {
  video.muted = !video.muted;
};
