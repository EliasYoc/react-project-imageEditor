/*
 * Lo que mueve las barras de la Píldora: cuánto suena cada parte del sonido en
 * cada momento. Se mide al leer el archivo (`bandMeter.ts`, que se carga solo
 * entonces) y se lee aquí al pintar.
 */

/** Cuántas veces por segundo se miden: lo que se mueve un video a 30 fps. */
export const BAND_RATE = 30;
/** Graves, medios bajos, medios y agudos. */
export const BAND_COUNT = 4;

/** Lo que sube la barra `band` en el segundo `seconds` del audio, de 0 a 1. */
export const bandLevelAt = (
  levels: Uint8Array,
  band: number,
  seconds: number
) => {
  const last = levels.length / BAND_COUNT - 1;
  // Cada medida es la de su tramo entero: vale en su centro.
  const position = Math.min(last, Math.max(0, seconds * BAND_RATE - 0.5));
  const before = Math.floor(position);
  const after = Math.min(before + 1, last);
  const weight = position - before;
  const at = (moment: number) => levels[moment * BAND_COUNT + band] / 255;
  return at(before) * (1 - weight) + at(after) * weight;
};
