import { PEAK_SECONDS } from "../../../lib/audio/peaks";
import type { AudioClip } from "../../model/types";

/** El trozo que suena, y su onda si ya se leyó. */
export type CardClip = Pick<AudioClip, "start" | "length" | "peaks">;

/** Mientras no se ha leído la onda, las barras se mueven casi del todo. */
const ENERGY_WITHOUT_PEAKS = 0.8;
/** Lo más bajo que queda una barra: nunca desaparece del todo. */
const MIN_BAR = 0.25;
/** Lo que suben las barras en la parte más suave de la canción. */
const QUIET_REACH = 0.35;
const MIN_WAVE_BAR = 0.12;
/** La onda, mientras no se ha leído: plana y baja. */
const FLAT_WAVE_BAR = 0.3;

/**
 * Cada barra de la Píldora sube en `rise` segundos y baja en otros tantos,
 * desfasada `shift` segundos: los ritmos del boceto aprobado.
 */
const EQ_BARS = [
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

/** La energía del sonido en el segundo `seconds` del trozo, de 0 a 1. */
export const energyAt = (clip: CardClip, seconds: number) =>
  clip.peaks && clip.peaks.length > 0
    ? peakAt(clip.peaks, clip.start + seconds)
    : ENERGY_WITHOUT_PEAKS;

/**
 * La altura de las barras de la Píldora (de 0,25 a 1): cada una sube y baja a
 * su ritmo, para que no vayan a la vez, y llega más alto cuanto más fuerte
 * suena la música en ese momento.
 */
export const eqBarHeights = (energy: number, seconds: number) => {
  const reach = QUIET_REACH + (1 - QUIET_REACH) * clamp(energy, 0, 1);
  return EQ_BARS.map(({ rise, shift }) => {
    const wobble = 0.5 - 0.5 * Math.cos((Math.PI * (seconds + shift)) / rise);
    return MIN_BAR + (1 - MIN_BAR) * wobble * reach;
  });
};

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
