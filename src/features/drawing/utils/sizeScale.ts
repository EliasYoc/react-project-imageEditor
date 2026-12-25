/** Posiciones del slider (más que tamaños: así el movimiento es continuo). */
export const SLIDER_STEPS = 1000;
/** Cuántas posiciones avanza un paso del teclado. */
const KEYBOARD_STEP = 5;

interface Range {
  min: number;
  max: number;
}

/**
 * Escala cuadrática para el tamaño del pincel: la mitad del slider cubre los
 * tamaños pequeños (1–50 de 200), donde una diferencia de pocos píxeles se
 * nota mucho (pluma, lápiz). Con una escala lineal, el 1–10 ocuparía un 5 %.
 */
export const sliderToSize = (position: number, { min, max }: Range) =>
  Math.round(min + (max - min) * (position / SLIDER_STEPS) ** 2);

export const sizeToSlider = (size: number, { min, max }: Range) =>
  Math.round(
    SLIDER_STEPS *
      Math.sqrt(Math.min(1, Math.max(0, (size - min) / (max - min))))
  );

/**
 * El tamaño que queda al dar unos pasos con el teclado: como mínimo cambia
 * 1 px. En los tamaños pequeños, un paso del slider es menos que eso: se
 * redondearía al mismo tamaño y las flechas no harían nada.
 */
export const stepSize = (size: number, steps: number, range: Range) => {
  // Un tamaño ya pasado del límite hacia donde va la flecha se queda igual:
  // si no, un texto de antes de cambiar los límites del slider (más grande
  // que el máximo) encogería con la flecha hacia arriba.
  const isPastLimit =
    (steps > 0 && size >= range.max) || (steps < 0 && size <= range.min);
  if (isPastLimit) return size;
  const position = sizeToSlider(size, range) + steps * KEYBOARD_STEP;
  const next = sliderToSize(
    Math.min(SLIDER_STEPS, Math.max(0, position)),
    range
  );
  const stepped = next === size ? size + Math.sign(steps) : next;
  return Math.min(range.max, Math.max(range.min, stepped));
};
