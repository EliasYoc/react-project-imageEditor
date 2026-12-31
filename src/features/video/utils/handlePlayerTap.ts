import { isVolumeOpen, setVolumeOpen } from "../stores/volumeStore";
import { toggleDocumentPlayback } from "./playback";

/**
 * Un toque en el lienzo, en la sección Reproductor: cierra el volumen si está
 * abierto y, si no, reproduce o pausa.
 */
export const handlePlayerTap = () => {
  if (isVolumeOpen()) setVolumeOpen(false);
  else toggleDocumentPlayback();
};
