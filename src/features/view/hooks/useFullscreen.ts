import { useSyncExternalStore } from "react";

const subscribe = (onChange: () => void) => {
  document.addEventListener("fullscreenchange", onChange);
  return () => document.removeEventListener("fullscreenchange", onChange);
};

// Con `Boolean`: donde no existe la API, `fullscreenElement` es undefined.
const isFullscreenNow = () => Boolean(document.fullscreenElement);

/**
 * La pantalla completa del navegador para toda la app: los paneles abiertos
 * siguen a la vista. `canFullscreen` es false donde no existe, como en el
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
