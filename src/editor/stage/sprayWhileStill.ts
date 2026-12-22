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
    if (!pointer || !last) return;
    const moved = Math.hypot(pointer.x - last.x, pointer.y - last.y);
    last = pointer;
    if (moved < spacing) spray(pointer);
  }, SPRAY_INTERVAL_MS);

  const stop = () => {
    clearInterval(timer);
    window.removeEventListener("blur", stop);
  };
  // Al cambiar de ventana con el botón apretado puede no llegar el aviso de
  // que se soltó, y seguiría pintando solo. No se pregunta por el foco
  // (`document.hasFocus()`): en el iPhone, fuera de Safari, puede decir que no
  // lo hay aunque se esté dibujando.
  window.addEventListener("blur", stop);
  return stop;
};
