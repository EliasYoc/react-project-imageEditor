import type { Random } from "./random";

/**
 * Ayudas para generar las texturas de ruido de los pinceles de grano (el
 * papel y la punta). Son cuadradas, de lado potencia de 2, y sus bordes dan
 * la vuelta: una textura que se repite no tiene costuras.
 */

/** Ruido blanco (0–1) de `side` × `side`. */
export const whiteNoise = (side: number, random: Random) => {
  const noise = new Float32Array(side * side);
  for (let index = 0; index < noise.length; index++) noise[index] = random();
  return noise;
};

/**
 * Media de cada valor con sus vecinos a `radius` en una dirección. Los bordes
 * dan la vuelta (`& mask`, que con un lado potencia de 2 vale también para
 * los índices negativos).
 */
const blurLines = (
  input: Float32Array,
  side: number,
  radius: number,
  isVertical: boolean
) => {
  const output = new Float32Array(input.length);
  const mask = side - 1;
  const step = isVertical ? side : 1;
  const lineStep = isVertical ? 1 : side;
  const count = radius * 2 + 1;
  for (let line = 0; line < side; line++) {
    const start = line * lineStep;
    let sum = 0;
    for (let i = -radius; i <= radius; i++)
      sum += input[start + (i & mask) * step];
    for (let i = 0; i < side; i++) {
      output[start + i * step] = sum / count;
      sum +=
        input[start + ((i + radius + 1) & mask) * step] -
        input[start + ((i - radius) & mask) * step];
    }
  }
  return output;
};

/** Desenfoque de caja de `radius` texels en las dos direcciones. */
export const boxBlur = (input: Float32Array, side: number, radius: number) =>
  blurLines(blurLines(input, side, radius, false), side, radius, true);

/** Deja los valores con media 0 y desviación 1 (para sumar capas con un peso). */
export const standardize = (values: Float32Array) => {
  // Bucles con índice: son los que más rápido van con arrays de 262 144 valores.
  let sum = 0;
  for (let index = 0; index < values.length; index++) sum += values[index];
  const mean = sum / values.length;
  let squares = 0;
  for (let index = 0; index < values.length; index++) {
    squares += (values[index] - mean) ** 2;
  }
  const deviation = Math.sqrt(squares / values.length) || 1;
  const standard = new Float32Array(values.length);
  for (let index = 0; index < values.length; index++) {
    standard[index] = (values[index] - mean) / deviation;
  }
  return standard;
};

/** Intervalos del histograma con el que se ecualiza. */
const HISTOGRAM_BINS = 4096;

/**
 * Reparte los valores por igual entre 0 y 255 (los ecualiza): cada altura es
 * igual de frecuente. Así, para llegar a una parte `p` del papel basta con
 * llegar a los texels que pasan de 255 × (1 − p).
 */
export const equalize = (values: Float32Array) => {
  let min = Infinity;
  let max = -Infinity;
  for (let index = 0; index < values.length; index++) {
    if (values[index] < min) min = values[index];
    if (values[index] > max) max = values[index];
  }
  const scale = (HISTOGRAM_BINS - 1) / (max - min || 1);
  const binOf = new Uint16Array(values.length);
  const bins = new Uint32Array(HISTOGRAM_BINS);
  for (let index = 0; index < values.length; index++) {
    const bin = Math.round((values[index] - min) * scale);
    binOf[index] = bin;
    bins[bin]++;
  }
  // Cada intervalo, al puesto medio que ocupan sus valores.
  const levels = new Uint8Array(HISTOGRAM_BINS);
  let below = 0;
  for (let bin = 0; bin < HISTOGRAM_BINS; bin++) {
    const middle = below + bins[bin] / 2;
    levels[bin] = Math.min(255, Math.floor((middle / values.length) * 256));
    below += bins[bin];
  }
  const equalized = new Uint8Array(values.length);
  for (let index = 0; index < values.length; index++) {
    equalized[index] = levels[binOf[index]];
  }
  return equalized;
};
