import { BAND_COUNT, BAND_RATE } from "./bandLevels";
import { createPeakMeter } from "./peaks";

/** Con estas muestras por segundo basta: con menos, se tarda menos. */
const ENOUGH_SAMPLE_RATE = 22050;

/** Las `BAND_COUNT` partes del sonido (en Hz). */
const BANDS = [
  { kind: "lowpass", frequency: 140 },
  { kind: "bandpass", frequency: 350 },
  { kind: "bandpass", frequency: 1300 },
  { kind: "highpass", frequency: 4500 },
] as const;

/**
 * Un golpe se mide contra lo más fuerte y lo más suave que suena a su
 * alrededor, a esta distancia en segundos: así se ve también en una canción
 * que suena siempre igual de fuerte.
 */
const NEARBY_SECONDS = 1;
/** Cuánto pesa el golpe; el resto es el volumen de la banda. */
const HIT_WEIGHT = 0.7;
/** Por debajo de esta parte del volumen, un cambio no es un golpe entero. */
const MIN_HIT_RANGE = 0.4;
/** Un golpe sube de una vez y baja poco a poco: a la tercera parte, en esto. */
const FALL_SECONDS = 0.18;

type Band = (typeof BANDS)[number];

/**
 * Un filtro de segundo orden («biquad», las fórmulas del Audio EQ Cookbook)
 * que se acuerda de las últimas muestras de un trozo al siguiente.
 */
const createFilter = ({ kind, frequency }: Band, sampleRate: number) => {
  // Con pocas muestras por segundo (una nota de voz), los agudos llegan menos.
  const angle =
    (2 * Math.PI * Math.min(frequency, sampleRate * 0.4)) / sampleRate;
  const cos = Math.cos(angle);
  const alpha = Math.sin(angle) / Math.SQRT2;
  const scale = 1 / (1 + alpha);
  const [b0, b1, b2] = {
    lowpass: [(1 - cos) / 2, 1 - cos, (1 - cos) / 2],
    bandpass: [alpha, 0, -alpha],
    highpass: [(1 + cos) / 2, -(1 + cos), (1 + cos) / 2],
  }[kind].map((value) => value * scale);
  const a1 = -2 * cos * scale;
  const a2 = (1 - alpha) * scale;
  const memory = new Float64Array(4);

  return (input: Float32Array, output: Float32Array) => {
    // En variables locales: leer la memoria en cada muestra va diez veces
    // más lento, y una canción tiene millones.
    let [x1, x2, y1, y2] = memory;
    for (let index = 0; index < input.length; index++) {
      const x = input[index];
      const y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
      x2 = x1;
      x1 = x;
      y2 = y1;
      y1 = y;
      output[index] = y;
    }
    memory.set([x1, x2, y1, y2]);
  };
};

/** De la energía de una banda a lo que sube su barra (de 0 a 1). */
const barLevels = (energy: Float32Array) => {
  const reach = Math.round(NEARBY_SECONDS * BAND_RATE);
  const fall = Math.exp(-1 / (FALL_SECONDS * BAND_RATE));
  let previous = 0;
  return energy.map((value, index) => {
    const nearby = energy.subarray(Math.max(0, index - reach), index + reach);
    let [loudest, quietest] = [0, 1];
    for (const other of nearby) {
      loudest = Math.max(loudest, other);
      quietest = Math.min(quietest, other);
    }
    const range = Math.max(loudest - quietest, loudest * MIN_HIT_RANGE);
    const level =
      loudest > 0
        ? Math.sqrt(loudest) *
          (HIT_WEIGHT * ((value - quietest) / range) +
            (1 - HIT_WEIGHT) * (value / loudest))
        : 0;
    previous = Math.max(level, previous * fall);
    return previous;
  });
};

/**
 * Mide cuánto suena cada parte del sonido, `BAND_RATE` veces por segundo,
 * mientras se decodifica el audio. Con eso, las barras de la Píldora saltan
 * con la música: el bombo mueve la primera y los platillos, la última.
 */
export const createBandMeter = (duration: number) => {
  const meters = BANDS.map(() => createPeakMeter(duration, 1 / BAND_RATE));
  let filters: ReturnType<typeof createFilter>[] | null = null;
  let mono = new Float32Array(0);
  let filtered = new Float32Array(0);

  return {
    /** Añade un trozo decodificado, seguido del anterior (ver `createPeakMeter`). */
    add(
      channels: readonly Float32Array[],
      timestamp: number,
      sampleRate: number
    ) {
      // De cada `step` muestras (dos, a 44,1 o 48 kHz) sale una, su suma.
      const step = Math.max(1, Math.floor(sampleRate / ENOUGH_SAMPLE_RATE));
      const rate = sampleRate / step;
      const length = Math.floor((channels[0]?.length ?? 0) / step);
      filters ??= BANDS.map((band) => createFilter(band, rate));
      if (mono.length !== length) {
        mono = new Float32Array(length);
        filtered = new Float32Array(length);
      }
      // Sumas y no medias: cada banda se mide contra sí misma.
      mono.fill(0);
      for (const channel of channels) {
        for (let index = 0; index < length; index++) {
          for (let offset = 0; offset < step; offset++) {
            mono[index] += channel[index * step + offset];
          }
        }
      }
      filters.forEach((filter, band) => {
        filter(mono, filtered);
        meters[band].add([filtered], timestamp, rate);
      });
    },

    /**
     * Lo que sube cada barra en cada momento, de 0 a 255: las `BAND_COUNT`
     * del primero, las del segundo… Una canción de 4 minutos ocupa 29 kB.
     */
    levels() {
      const bars = meters.map((meter) => barLevels(meter.peaks()));
      return Uint8Array.from(
        { length: bars[0].length * BAND_COUNT },
        (_, index) =>
          Math.round(
            bars[index % BAND_COUNT][Math.floor(index / BAND_COUNT)] * 255
          )
      );
    },
  };
};
