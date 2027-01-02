import { useCallback, useSyncExternalStore } from "react";

/** Los eventos con los que el `<video>` avisa de que se puso en marcha o se paró. */
const EVENTS = ["play", "pause", "ended"] as const;

/**
 * Si el video está en marcha. El propio `<video>` es la única fuente de verdad:
 * no hay un store con una copia que pueda quedarse atrás.
 */
export const useIsVideoPlaying = (video: HTMLVideoElement): boolean => {
  const subscribe = useCallback(
    (notify: () => void) => {
      for (const type of EVENTS) video.addEventListener(type, notify);
      return () => {
        for (const type of EVENTS) video.removeEventListener(type, notify);
      };
    },
    [video]
  );
  return useSyncExternalStore(subscribe, () => !video.paused && !video.ended);
};
