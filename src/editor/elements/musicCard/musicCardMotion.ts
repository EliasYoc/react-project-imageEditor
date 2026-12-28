import { bandLevelAt } from "../../../lib/audio/bandLevels";
import { PEAK_SECONDS } from "../../../lib/audio/peaks";
import type { AudioClip } from "../../model/types";

/** El trozo que suena, y su onda y sus bandas si ya se leyeron. */
export type CardClip = Pick<
  AudioClip,
  "start" | "length" | "peaks" | "bandLevels"
>;

/** Lo más bajo que queda una barra: nunca desaparece del todo. */
const MIN_BAR = 0.18;
const MIN_WAVE_BAR = 0.12;
/** La onda, mientras no se ha leído: plana y baja. */
const FLAT_WAVE_BAR = 0.3;

/**
 * Mientras se lee la canción, las barras de la Píldora se mueven solas: cada
 * una sube en `rise` segundos y baja en otros tantos, desfasada `shift`
 * segundos.
 */
const WAITING_BARS = [
  { rise: 0.82, shift: 0.2 },
  { rise: 1.06, shift: 0.55 },
  { rise: 0.7, shift: 0.1 },
  { rise: 0.94, shift: 0.4 },
];

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

/** La energía de la onda en un segundo del archivo, entre dos medidas. */
const peakAt = (peaks: Float32Array, fileSeconds: number) => {
  const position = clamp(fileSeconds / PEAK_SECONDS, 0, peaks.length - 1);
  const before = Math.floor(position);
  const after = Math.min(before + 1, peaks.length - 1);
  const weight = position - before;
  return peaks[before] * (1 - weight) + peaks[after] * weight;
};

/**
 * La altura de las barras de la Píldora (de 0,18 a 1) en el segundo `seconds`
 * del trozo: de los graves (la primera) a los agudos, lo que suena entonces.
 */
export const eqBarHeights = (
  { start, bandLevels }: CardClip,
  seconds: number
) =>
  WAITING_BARS.map(({ rise, shift }, band) => {
    const level = bandLevels
      ? bandLevelAt(bandLevels, band, start + seconds)
      : 0.5 - 0.5 * Math.cos((Math.PI * (seconds + shift)) / rise);
    return MIN_BAR + (1 - MIN_BAR) * level;
  });

/**
 * La onda del trozo en `count` barras (de 0,12 a 1): cada una, la energía más
 * alta de su parte del trozo. Sin la onda leída, barras planas.
 */
export const waveBars = (clip: CardClip, count: number) => {
  const { peaks } = clip;
  if (!peaks || peaks.length === 0) return Array(count).fill(FLAT_WAVE_BAR);
  const step = clip.length / count;
  return Array.from({ length: count }, (_, index) => {
    const from = clip.start + index * step;
    let loudest = peakAt(peaks, from + step / 2);
    for (let seconds = from; seconds < from + step; seconds += PEAK_SECONDS) {
      loudest = Math.max(loudest, peakAt(peaks, seconds));
    }
    return clamp(loudest, MIN_WAVE_BAR, 1);
  });
};

/** Lo que espera un texto que no cabe antes de deslizarse, en segundos. */
const SLIDE_PAUSE = 1.5;
/** A qué velocidad se desliza, en unidades de tarjeta por segundo. */
const SLIDE_SPEED = 40;
/** El hueco entre el final del texto y su copia, en unidades de tarjeta. */
export const SLIDE_GAP = 40;

/**
 * Cuánto se ha deslizado a la izquierda un texto que no cabe en su caja: se
 * queda quieto `SLIDE_PAUSE` y luego avanza hasta que su copia (detrás, tras
 * `SLIDE_GAP`) ocupa su sitio, y vuelve a empezar sin saltos. Un texto que
 * cabe no se mueve (0).
 */
export const slideOffset = (
  textWidth: number,
  boxWidth: number,
  seconds: number
) => {
  if (textWidth <= boxWidth) return 0;
  const distance = textWidth + SLIDE_GAP;
  const loop = SLIDE_PAUSE + distance / SLIDE_SPEED;
  const inLoop = ((seconds % loop) + loop) % loop;
  return inLoop <= SLIDE_PAUSE ? 0 : (inLoop - SLIDE_PAUSE) * SLIDE_SPEED;
};
