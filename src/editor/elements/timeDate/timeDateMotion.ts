import type { TimeDesign, TimeElement } from "../../model/types";
import { isDaytime } from "./timeDateFormat";

/**
 * Lo que se mueve en un sticker de hora «Animado», en el segundo `seconds`
 * de las animaciones. Con «Quieto», todo está en su momento fijo: los dos
 * puntos encendidos, el neón sin parpadear, el segundero en el 8, el sol
 * sin girar y Grande a su tamaño. Las medidas parten del boceto aprobado; en
 * Grande, Neón y Tarjeta, el dueño pidió que el movimiento se notara más.
 */
export interface TimeMotion {
  /** Lo visibles que están los dos puntos (parpadean una vez por segundo). */
  colonAlpha: number;
  /** Lo visible que está el neón (parpadea como un tubo). */
  neonAlpha: number;
  /** El ángulo del segundero de Agujas, en grados desde las 12. */
  secondAngle: number;
  /** El giro del sol de Tarjeta, en grados. */
  sunAngle: number;
  /** Lo visible que está la luna de Tarjeta (brilla y se apaga). */
  moonAlpha: number;
  /** El balanceo de la luna de Tarjeta, en grados. */
  moonAngle: number;
  /** El tamaño de la hora de Grande, que «respira» (1: el suyo). */
  breathScale: number;
}

const STILL_MOTION: TimeMotion = {
  colonAlpha: 1,
  neonAlpha: 1,
  secondAngle: 48,
  sunAngle: 0,
  moonAlpha: 1,
  moonAngle: 0,
  breathScale: 1,
};

const DIM_COLON_ALPHA = 0.15;
/** La vuelta del segundero: 60 s, empezando en el segundo 8 (48°). */
const SECOND_HAND_START = 48;
const SUN_TURN_SECONDS = 8;
/** La luna tarda 3 s en apagarse y otros 3 en volver. */
const MOON_HALF_SECONDS = 3;
const MOON_DIM_ALPHA = 0.25;
/** Lo que se mece la luna hacia cada lado, en grados (una ida y vuelta cada 6 s). */
const MOON_SWING = 14;
/** Grande crece un 8 % y vuelve cada 2 s, con el pico al encenderse los dos puntos. */
const BREATH_SECONDS = 2;
const BREATH_GROWTH = 0.08;
const NEON_CYCLE_SECONDS = 3;
/** El neón casi apagado: el tubo se sigue viendo un poco, como uno de verdad. */
const NEON_OFF = 0.2;
/**
 * Los parpadeos del neón: [parte del ciclo, lo visible que está]. Dos
 * rápidos y, después, uno largo con un tartamudeo.
 */
const NEON_FLICKER: [number, number][] = [
  [0, 1],
  [0.1, 1],
  [0.11, NEON_OFF],
  [0.14, NEON_OFF],
  [0.15, 1],
  [0.19, 1],
  [0.2, NEON_OFF],
  [0.23, 1],
  [0.55, 1],
  [0.56, NEON_OFF],
  [0.6, 0.6],
  [0.62, NEON_OFF],
  [0.68, NEON_OFF],
  [0.7, 1],
  [1, 1],
];

/** La parte que va de un ciclo de `period` segundos, de 0 a 1. */
const cyclePhase = (seconds: number, period: number) => {
  const phase = (seconds % period) / period;
  return phase < 0 ? phase + 1 : phase;
};

const neonAlphaAt = (phase: number) => {
  const next = NEON_FLICKER.findIndex(([at]) => at > phase);
  if (next <= 0) return 1;
  const [fromAt, from] = NEON_FLICKER[next - 1];
  const [toAt, to] = NEON_FLICKER[next];
  return from + ((to - from) * (phase - fromAt)) / (toAt - fromAt);
};

/** La luna se apaga y vuelve con la curva «ease-in-out» del boceto. */
const moonAlphaAt = (seconds: number) => {
  const phase = cyclePhase(seconds, 2 * MOON_HALF_SECONDS) * 2;
  const towardDim = phase <= 1 ? phase : 2 - phase;
  const eased = (1 - Math.cos(Math.PI * towardDim)) / 2;
  return 1 - (1 - MOON_DIM_ALPHA) * eased;
};

/** La luna se mece de un lado a otro, una ida y vuelta por cada vez que se apaga. */
const moonAngleAt = (seconds: number) =>
  MOON_SWING *
  Math.sin(2 * Math.PI * cyclePhase(seconds, 2 * MOON_HALF_SECONDS));

/** Grande respira: en el segundo par crece, en el impar vuelve. */
const breathScaleAt = (seconds: number) =>
  1 +
  (BREATH_GROWTH *
    (1 - Math.cos(2 * Math.PI * cyclePhase(seconds, BREATH_SECONDS)))) /
    2;

export const timeMotion = (time: TimeElement, seconds: number): TimeMotion =>
  time.isAnimated
    ? {
        colonAlpha: cyclePhase(seconds, 1) < 0.5 ? 1 : DIM_COLON_ALPHA,
        neonAlpha: neonAlphaAt(cyclePhase(seconds, NEON_CYCLE_SECONDS)),
        secondAngle: SECOND_HAND_START + cyclePhase(seconds, 60) * 360,
        sunAngle: cyclePhase(seconds, SUN_TURN_SECONDS) * 360,
        moonAlpha: moonAlphaAt(seconds),
        moonAngle: moonAngleAt(seconds),
        breathScale: breathScaleAt(seconds),
      }
    : STILL_MOTION;

/**
 * Lo que se mueve en cada diseño, como un número que cambia solo cuando
 * cambia lo que se ve. El lienzo repinta cuando cambia: los dos puntos, dos
 * veces por segundo; el segundero, el sol, la luna y Grande, casi en cada
 * frame.
 */
const MOTION_KEYS: Record<
  TimeDesign,
  (motion: TimeMotion, time: TimeElement) => number
> = {
  big: (motion) =>
    Math.round(motion.breathScale * 1000) * 2 + Number(motion.colonAlpha === 1),
  pill: (motion) => motion.colonAlpha,
  flip: (motion) => motion.colonAlpha,
  alarm: (motion) => motion.colonAlpha,
  pixel: (motion) => motion.colonAlpha,
  neon: (motion) => Math.round(motion.neonAlpha * 20),
  hands: (motion) => Math.round(motion.secondAngle * 4),
  card: (motion, time) =>
    (isDaytime(time.hour)
      ? Math.round(motion.sunAngle * 2)
      : Math.round(motion.moonAlpha * 50) * 1000 +
        Math.round(motion.moonAngle * 4) +
        500) *
      2 +
    Number(motion.colonAlpha === 1),
};

/** La clave de lo que se ve de `time` en `seconds` (ver `MOTION_KEYS`). */
export const timeMotionKey = (time: TimeElement, seconds: number) =>
  MOTION_KEYS[time.design](timeMotion(time, seconds), time);
