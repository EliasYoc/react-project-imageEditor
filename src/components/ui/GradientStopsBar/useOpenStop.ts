import { useState } from "react";

interface OpenStop {
  stopId: string;
  /** La parada en la barra: el globo apunta a ella. */
  element: HTMLElement;
}

/**
 * La parada con su color abierto en un globo, para los degradados de «Fondo»
 * y del texto. `openStop` va en `onStopClick` de la barra: elige la parada y
 * abre su globo. `anchorFor` da el elemento al que apunta el globo solo si es
 * de esa parada; si ya no existe (p. ej. al deshacer), da `null` y el globo
 * se cierra.
 */
export const useOpenStop = (selectStop: (stopId: string) => void) => {
  const [openedStop, setOpenedStop] = useState<OpenStop | null>(null);

  const openStop = (stopId: string, element: HTMLElement) => {
    selectStop(stopId);
    setOpenedStop({ stopId, element });
  };

  const anchorFor = (stopId: string) =>
    openedStop?.stopId === stopId ? openedStop.element : null;

  const closeStop = () => setOpenedStop(null);

  return { openStop, anchorFor, closeStop };
};
