/**
 * Textos de la barra de paradas y de su globo, iguales en el degradado de
 * «Fondo» y en el del texto («Fuente y estilo»).
 */

/** Ayuda encima de la barra: cómo añadir una parada y cambiar su color. */
export const GRADIENT_STOPS_HINT =
  "Toca la barra de colores para añadir una parada. Selecciona una parada para cambiar su color.";

/** Nombre del globo con el color de una parada (`index` empieza en 0). */
export const stopColorLabel = (index: number) =>
  `Color de la parada ${index + 1}`;
