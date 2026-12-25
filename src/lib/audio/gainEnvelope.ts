export interface GainShape {
  /** Lo que dura el trozo, en segundos. */
  length: number;
  /** Volumen, de 0 a 1. */
  volume: number;
  /** Segundos que tarda en subir desde 0 al empezar (0 = sin fundido). */
  fadeIn: number;
  /** Segundos que tarda en bajar a 0 al final (0 = sin fundido). */
  fadeOut: number;
}

export interface GainPoint {
  /** Segundo del trozo. */
  time: number;
  value: number;
}

/**
 * Los puntos del volumen a lo largo del trozo: el primero es el valor al
 * empezar y entre cada dos se va en línea recta.
 */
export const gainEnvelope = ({
  length,
  volume,
  fadeIn,
  fadeOut,
}: GainShape): GainPoint[] => [
  { time: 0, value: fadeIn > 0 ? 0 : volume },
  ...(fadeIn > 0 ? [{ time: fadeIn, value: volume }] : []),
  ...(fadeOut > 0
    ? [
        { time: Math.max(fadeIn, length - fadeOut), value: volume },
        { time: length, value: 0 },
      ]
    : []),
];

/** Programa los puntos de `gainEnvelope` en un parámetro de Web Audio. */
export const applyGainEnvelope = (param: AudioParam, points: GainPoint[]) => {
  const [first, ...rest] = points;
  param.setValueAtTime(first.value, first.time);
  for (const { time, value } of rest) {
    param.linearRampToValueAtTime(value, time);
  }
};
