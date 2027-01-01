/** Hasta aquí, el sonido no cambia. */
const THRESHOLD = 0.8;

/**
 * Baja los picos de una mezcla para que no pasen de 1, en el propio array: dos
 * sonidos fuertes a la vez suman más de lo que cabe, y cortarlos en seco
 * suena a roto. Lo que no llega a `THRESHOLD` se queda igual, y de ahí para
 * arriba sube cada vez menos.
 */
export const limitPeaks = (samples: Float32Array) => {
  const room = 1 - THRESHOLD;
  for (let index = 0; index < samples.length; index++) {
    const level = Math.abs(samples[index]);
    if (level <= THRESHOLD) continue;
    const limited = THRESHOLD + room * Math.tanh((level - THRESHOLD) / room);
    samples[index] = Math.sign(samples[index]) * limited;
  }
};
