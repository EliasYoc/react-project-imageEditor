import { useSyncExternalStore } from "react";

const subscribe = (onChange: () => void) => {
  document.addEventListener("fullscreenchange", onChange);
  return () => document.removeEventListener("fullscreenchange", onChange);
};

const isFullscreenNow = () => document.fullscreenElement !== null;

/**
 * La pantalla completa del navegador para toda la app (el panel abierto
 * sigue a la vista). `canFullscreen` es false donde no existe, como en el
 * Safari del iPhone. Si el navegador la rechaza, la promesa falla a la
 * vista (en la consola).
 */
export const useFullscreen = () => {
  const isFullscreen = useSyncExternalStore(subscribe, isFullscreenNow);

  const toggleFullscreen = () =>
    isFullscreen
      ? document.exitFullscreen()
      : document.documentElement.requestFullscreen();

  return {
    canFullscreen: document.fullscreenEnabled === true,
    isFullscreen,
    toggleFullscreen,
  };
};
