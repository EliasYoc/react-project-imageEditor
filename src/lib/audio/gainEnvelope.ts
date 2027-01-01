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

/** El volumen en el segundo `time` del trozo. */
export const gainAt = (points: GainPoint[], time: number) => {
  const nextIndex = points.findIndex((point) => point.time > time);
  if (nextIndex === -1) return points[points.length - 1].value;
  const next = points[nextIndex];
  if (nextIndex === 0) return next.value;
  const previous = points[nextIndex - 1];
  const progress = (time - previous.time) / (next.time - previous.time);
  return previous.value + (next.value - previous.value) * progress;
};

/**
 * Programa los puntos de `gainEnvelope` en un parámetro de Web Audio, desde el
 * segundo `from` del trozo, que suena en el momento `when` del contexto.
 */
export const applyGainEnvelope = (
  param: AudioParam,
  points: GainPoint[],
  { from = 0, when = 0 }: { from?: number; when?: number } = {}
) => {
  param.setValueAtTime(gainAt(points, from), when);
  for (const { time, value } of points) {
    if (time > from) param.linearRampToValueAtTime(value, when + time - from);
  }
};
