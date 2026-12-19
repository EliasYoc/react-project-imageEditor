import { createRandom, type Random } from "./random";

/**
 * Lado de la tesela del papel, en píxeles del documento. Es potencia de 2:
 * un índice se lleva dentro de la tesela con `& GRAIN_MASK`, también si es
 * negativo.
 */
export const GRAIN_SIZE = 256;
const GRAIN_MASK = GRAIN_SIZE - 1;

/** Semilla fija: el papel es el mismo en el lienzo, al deshacer y al exportar. */
const GRAIN_SEED = 0x9a7e;

/**
 * Radio del suavizado de las dos capas de ruido, en píxeles: la fina hace los
 * poros del papel (de 2 o 3 px) y la gruesa, sus irregularidades.
 */
const FINE_RADIUS = 1;
const COARSE_RADIUS = 3;
/** Peso de la capa gruesa respecto a la fina (las dos con la misma variación). */
const COARSE_WEIGHT = 0.2;

/** Intervalos del histograma con el que se ecualiza. */
const HISTOGRAM_BINS = 4096;

/**
 * Media de cada valor con sus vecinos a `radius` en una dirección (`step` = 1,
 * en horizontal; `GRAIN_SIZE`, en vertical). Los bordes dan la vuelta: así la
 * tesela se repite sin costuras.
 */
const boxBlur = (input: Float32Array, radius: number, step: number) => {
  const output = new Float32Array(input.length);
  const lineStep = step === 1 ? GRAIN_SIZE : 1;
  const count = radius * 2 + 1;
  for (let line = 0; line < GRAIN_SIZE; line++) {
    const start = line * lineStep;
    const at = (i: number) => input[start + (i & GRAIN_MASK) * step];
    let sum = 0;
    for (let i = -radius; i <= radius; i++) sum += at(i);
    for (let i = 0; i < GRAIN_SIZE; i++) {
      output[start + i * step] = sum / count;
      sum += at(i + radius + 1) - at(i - radius);
    }
  }
  return output;
};

/** Deja los valores con media 0 y desviación 1 (para sumar capas con un peso). */
const standardize = (values: Float32Array) => {
  let sum = 0;
  for (const value of values) sum += value;
  const mean = sum / values.length;
  let squares = 0;
  for (const value of values) squares += (value - mean) ** 2;
  const deviation = Math.sqrt(squares / values.length) || 1;
  return values.map((value) => (value - mean) / deviation);
};

/** Ruido blanco suavizado con dos pasadas de caja en cada dirección (casi una gaussiana). */
const smoothNoise = (random: Random, radius: number, passes: number) => {
  let values = Float32Array.from({ length: GRAIN_SIZE * GRAIN_SIZE }, () =>
    random()
  );
  for (let pass = 0; pass < passes; pass++) {
    values = boxBlur(boxBlur(values, radius, 1), radius, GRAIN_SIZE);
  }
  return standardize(values);
};

/**
 * Reparte los valores por igual entre 0 y 255 (los ecualiza): cada altura del
 * papel es igual de frecuente. Así, para cubrir una fracción `p` del papel
 * basta con pintar los píxeles cuyo grano pasa de 255 × (1 − p).
 */
const equalize = (values: Float32Array) => {
  let min = Infinity;
  let max = -Infinity;
  for (const value of values) {
    min = Math.min(min, value);
    max = Math.max(max, value);
  }
  const scale = (HISTOGRAM_BINS - 1) / (max - min || 1);
  const binOf = (value: number) => Math.round((value - min) * scale);
  const bins = new Uint32Array(HISTOGRAM_BINS);
  for (const value of values) bins[binOf(value)]++;
  // Cada intervalo, al puesto medio que ocupan sus valores.
  const levels = new Uint8Array(HISTOGRAM_BINS);
  let below = 0;
  for (let bin = 0; bin < HISTOGRAM_BINS; bin++) {
    const middle = below + bins[bin] / 2;
    levels[bin] = Math.min(255, Math.floor((middle / values.length) * 256));
    below += bins[bin];
  }
  return Uint8Array.from(values, (value) => levels[binOf(value)]);
};

let paper: Uint8Array | null = null;

/**
 * Tesela del papel: la altura (0–255) de cada píxel, ecualizada. Se calcula
 * la primera vez que se usa (unos milisegundos) y se guarda.
 */
export const getPaperGrain = () => {
  if (paper) return paper;
  const random = createRandom(GRAIN_SEED);
  const fine = smoothNoise(random, FINE_RADIUS, 1);
  const coarse = smoothNoise(random, COARSE_RADIUS, 2);
  paper = equalize(
    fine.map((value, index) => value + COARSE_WEIGHT * coarse[index])
  );
  return paper;
};

/** Escala y desplazamiento de un contexto 2D (sin giro). */
export type ScaleTranslate = Pick<DOMMatrix, "a" | "d" | "e" | "f">;

/**
 * Lee el grano de `width` píxeles seguidos de la fila `y` del destino, desde
 * la columna `x`, en `out`.
 */
export type GrainRowReader = (
  y: number,
  x: number,
  width: number,
  out: Uint8Array
) => void;

/**
 * Lector del grano para un destino con la transformación `transform`. El
 * grano va en coordenadas del DOCUMENTO: en un destino ampliado (al exportar)
 * se interpola, y cae en el mismo sitio que en el lienzo.
 */
export const createGrainReader = ({
  a,
  d,
  e,
  f,
}: ScaleTranslate): GrainRowReader => {
  const tile = getPaperGrain();
  // El lienzo y el trazo en curso: cada píxel es un píxel del papel.
  if (a === 1 && d === 1 && Number.isInteger(e) && Number.isInteger(f)) {
    return (y, x, width, out) => {
      const row = ((y - f) & GRAIN_MASK) * GRAIN_SIZE;
      for (let i = 0; i < width; i++) {
        out[i] = tile[row + ((x + i - e) & GRAIN_MASK)];
      }
    };
  }
  return (y, x, width, out) => {
    // El centro del píxel en el documento, medido desde el centro del
    // primer píxel del papel.
    const v = (y + 0.5 - f) / d - 0.5;
    const rowIndex = Math.floor(v);
    const fy = v - rowIndex;
    const top = (rowIndex & GRAIN_MASK) * GRAIN_SIZE;
    const bottom = ((rowIndex + 1) & GRAIN_MASK) * GRAIN_SIZE;
    for (let i = 0; i < width; i++) {
      const u = (x + i + 0.5 - e) / a - 0.5;
      const column = Math.floor(u);
      const fx = u - column;
      const left = column & GRAIN_MASK;
      const right = (column + 1) & GRAIN_MASK;
      const upper =
        tile[top + left] + (tile[top + right] - tile[top + left]) * fx;
      const lower =
        tile[bottom + left] + (tile[bottom + right] - tile[bottom + left]) * fx;
      // + 0,5: al guardarlo en un Uint8Array se trunca; así se redondea.
      out[i] = upper + (lower - upper) * fy + 0.5;
    }
  };
};
