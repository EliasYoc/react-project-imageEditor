import { useEffect } from "react";
import { seekVideo } from "../../lib/seekVideo";
import type { VideoSource } from "../model/types";
import { videoClipEnd } from "../model/videoClip";
import { editorStore } from "../store/editorStore";
import { selectVideoClip } from "../store/selectors";
import { onVideoFrame } from "./videoFrames";
import { setVideoVolume } from "./videoVolume";

/*
 * El `<video>` tiene el archivo entero: aquí se consigue que solo se
 * reproduzca y se vea el trozo elegido (`videoClip`), con su volumen.
 */

/**
 * Mantiene el video dentro del trozo: al llegar a su final se para y, si el
 * trozo cambia (también al deshacer) y el video se queda fuera, salta a su
 * borde más cercano. También le pone su volumen. Devuelve cómo dejar de
 * hacerlo.
 */
export const followVideoClip = ({ element }: VideoSource) => {
  const clip = () => selectVideoClip(editorStore.getState());

  const moveInside = () => {
    const current = clip();
    if (!current) return;
    const { currentTime } = element;
    const inside = Math.min(
      Math.max(currentTime, current.start),
      videoClipEnd(current)
    );
    if (inside !== currentTime) seekVideo(element, inside);
  };
  const applyVolume = () => {
    const current = clip();
    if (current) setVideoVolume(element, current.volume);
  };
  const stopAtEnd = () => {
    const current = clip();
    // Al final del archivo ya se para el propio `<video>`.
    if (!current || element.paused || element.seeking) return;
    if (element.currentTime < videoClipEnd(current)) return;
    element.pause();
    moveInside();
  };

  moveInside();
  applyVolume();
  const stopFrames = onVideoFrame(element, stopAtEnd);
  const unsubscribe = editorStore.subscribe((state, previous) => {
    if (state.videoClip === previous.videoClip) return;
    moveInside();
    applyVolume();
  });
  return () => {
    stopFrames();
    unsubscribe();
  };
};

/** `followVideoClip` mientras el lienzo muestra `video`. */
export const useVideoClipPlayback = (video: VideoSource | null) => {
  useEffect(
    function keepVideoInsideClip() {
      return video ? followVideoClip(video) : undefined;
    },
    [video]
  );
};
