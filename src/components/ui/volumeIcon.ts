import { Volume1, Volume2, VolumeX } from "lucide-react";

/** El icono de un botón de volumen, de 0 a 1. */
export const volumeIconFor = (volume: number) => {
  if (volume === 0) return VolumeX;
  return volume < 0.5 ? Volume1 : Volume2;
};
