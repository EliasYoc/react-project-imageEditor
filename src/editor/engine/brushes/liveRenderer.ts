import type { StrokePoint } from "../../model/types";

/** Pinta el trazo en curso en su canvas, a medida que llegan puntos. */
export interface LiveRenderer {
  /**
   * `points` son los puntos nuevos. `tail`, lo que falta para llegar al
   * puntero (el estabilizador lleva el trazo por detrás): se ve como si el
   * trazo acabara ahí, y se quita con la siguiente tanda. Así lo que se ve al
   * arrastrar es lo que queda al soltar.
   */
  update: (
    points: readonly StrokePoint[],
    tail: readonly StrokePoint[]
  ) => void;
}
