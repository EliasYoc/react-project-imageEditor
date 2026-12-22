import type { StrokePoint } from "../model/types";

/**
 * Cada cuánto suelta pintura un aerosol quieto, en ms: 25 sellos por segundo,
 * más o menos los que deja al moverse despacio.
 */
export const SPRAY_INTERVAL_MS = 40;

interface SprayOptions {
  /** Dónde está el puntero, en el documento. */
  getPointer: () => StrokePoint | null;
  /** Lo que separa dos sellos del pincel, en píxeles del documento. */
  spacing: number;
  spray: (pointer: StrokePoint) => void;
}

/**
 * Un aerosol suelta pintura aunque no se mueva (`buildsUp` en `presets.ts`).
 * Llama a `spray` cada `SPRAY_INTERVAL_MS` si el puntero avanzó menos de
 * `spacing`: si avanzó más, ya dejó sus sellos por el camino. Así, cuanto más
 * despacio, más pintura, sin un salto entre moverse muy poco y estar quieto.
 *
 * Devuelve la función que lo para.
 */
export const sprayWhileStill = ({
  getPointer,
  spacing,
  spray,
}: SprayOptions) => {
  let last = getPointer();
  const timer = setInterval(() => {
    const pointer = getPointer();
    // Al cambiar de ventana con el botón apretado puede no llegar el aviso de
    // que se soltó: sin el foco, no pinta.
    if (!pointer || !last || !document.hasFocus()) return;
    const moved = Math.hypot(pointer.x - last.x, pointer.y - last.y);
    last = pointer;
    if (moved < spacing) spray(pointer);
  }, SPRAY_INTERVAL_MS);
  return () => clearInterval(timer);
};
