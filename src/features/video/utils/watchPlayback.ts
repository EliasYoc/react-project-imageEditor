import { onVideoFrame } from "../../../editor/stage/videoFrames";

/** Los eventos con los que el `<video>` avisa de que cambió de momento o de estado. */
const EVENTS = [
  "play",
  "pause",
  "ended",
  "timeupdate",
  "seeking",
  "seeked",
] as const;

/**
 * Llama a `onChange` cuando el video se pone en marcha, se para o cambia de
 * momento. Además de sus eventos se escucha cada fotograma nuevo, para que las
 * barras avancen suaves (`timeupdate` solo salta unas 4 veces por segundo).
 * Devuelve cómo dejar de escuchar.
 */
export const watchPlayback = (
  video: HTMLVideoElement,
  onChange: () => void
) => {
  for (const type of EVENTS) video.addEventListener(type, onChange);
  const stopFrames = onVideoFrame(video, onChange);
  return () => {
    for (const type of EVENTS) video.removeEventListener(type, onChange);
    stopFrames();
  };
};
