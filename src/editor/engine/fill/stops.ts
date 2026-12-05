import { createId } from "../../../lib/createId";
import type { ColorStop, Gradient, Rgba } from "../../model/types";

export const MIN_STOPS = 2;
export const MAX_STOPS = 8;

/** Como mucho, cuántas veces se repiten los colores en la vuelta de un cónico. */
export const MAX_REPETITIONS = 12;

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

/** Una parada que solo se pinta (sin id): las que salen de las del degradado. */
export type PaintStop = Pick<ColorStop, "offset" | "color">;

/** En orden de posición; con la misma posición, en el orden en que llegan. */
export const sortStops = <T extends PaintStop>(stops: readonly T[]) =>
  [...stops].sort((a, b) => a.offset - b.offset);

const sortedInRange = (stops: readonly ColorStop[]): PaintStop[] =>
  sortStops(stops).map(({ offset, color }) => ({
    offset: clamp01(offset),
    color,
  }));

/**
 * Las paradas de una vuelta, de 0 a 1, con el primer y el último color
 * hasta los extremos (como los pinta CSS): así cada copia de la vuelta se
 * ve igual que la vuelta entera.
 */
const smoothTurn = (stops: readonly ColorStop[]): PaintStop[] => {
  const sorted = sortedInRange(stops);
  const first = sorted[0];
  const last = sorted[sorted.length - 1];
  return [
    ...(first.offset > 0 ? [{ offset: 0, color: first.color }] : []),
    ...sorted,
    ...(last.offset < 1 ? [{ offset: 1, color: last.color }] : []),
  ];
};

/**
 * Una vuelta con bordes duros: cada color ocupa, sin mezclarse, la parte más
 * cercana a su parada. El corte va a mitad de camino entre dos paradas, donde
 * el degradado suave mezcla los dos colores a partes iguales; así no
 * desaparece ningún color, tampoco con paradas en 0 y en 1. Dos paradas en la
 * misma posición hacen el corte seco, en CSS y en el canvas.
 */
const hardTurn = (stops: readonly ColorStop[]): PaintStop[] => {
  const sorted = sortedInRange(stops);
  const cutBefore = (index: number) =>
    index === 0 ? 0 : (sorted[index - 1].offset + sorted[index].offset) / 2;
  return sorted.flatMap(({ color }, index) => [
    { offset: cutBefore(index), color },
    {
      offset: index === sorted.length - 1 ? 1 : cutBefore(index + 1),
      color,
    },
  ]);
};

/**
 * La vuelta en espejo: los colores en la primera mitad y al revés en la
 * segunda. Así el final de la vuelta vuelve al primer color y no queda el
 * corte donde el último color se encuentra con el primero. Al recorrer la
 * segunda mitad al revés, los cortes de los bordes duros siguen en orden.
 */
const mirroredTurn = (turn: readonly PaintStop[]): PaintStop[] => [
  ...turn.map(({ offset, color }) => ({ offset: offset / 2, color })),
  ...[...turn]
    .reverse()
    .map(({ offset, color }) => ({ offset: 1 - offset / 2, color })),
];

/**
 * Las paradas que se pintan en un cónico: las de una vuelta (suave o con
 * bordes duros, y quizá en espejo), repetidas `repetitions` veces. Como
 * `repeating-conic-gradient`, pero con paradas normales, que el canvas
 * también entiende.
 */
export const conicStops = ({
  stops,
  repetitions = 1,
  hasHardEdges = false,
  isMirrored = false,
}: Gradient): PaintStop[] => {
  const oneWay = hasHardEdges ? hardTurn(stops) : smoothTurn(stops);
  const turn = isMirrored ? mirroredTurn(oneWay) : oneWay;
  return Array.from({ length: repetitions }, (_, copy) =>
    turn.map(({ offset, color }) => ({
      offset: (copy + offset) / repetitions,
      color,
    }))
  ).flat();
};

const mix = (a: Rgba, b: Rgba, t: number): Rgba => ({
  r: Math.round(a.r + (b.r - a.r) * t),
  g: Math.round(a.g + (b.g - a.g) * t),
  b: Math.round(a.b + (b.b - a.b) * t),
  a: +(a.a + (b.a - a.a) * t).toFixed(3),
});

/** Color del degradado en una posición (interpolando entre sus paradas). */
export const colorAt = (stops: readonly ColorStop[], offset: number): Rgba => {
  const sorted = sortStops(stops);
  if (!sorted.length) return { r: 0, g: 0, b: 0, a: 1 };
  if (offset <= sorted[0].offset) return { ...sorted[0].color };
  for (let i = 1; i < sorted.length; i++) {
    const before = sorted[i - 1];
    const after = sorted[i];
    if (offset <= after.offset) {
      const span = after.offset - before.offset;
      return mix(
        before.color,
        after.color,
        span ? (offset - before.offset) / span : 0
      );
    }
  }
  return { ...sorted[sorted.length - 1].color };
};

/**
 * Parada nueva en `offset` con el color que ya tiene el degradado en ese
 * punto: añadirla no cambia cómo se ve hasta que se le cambia el color.
 */
export const addStop = (
  gradient: Gradient,
  offset: number,
  id: string = createId()
): Gradient => {
  if (gradient.stops.length >= MAX_STOPS) return gradient;
  const position = clamp01(offset);
  return {
    ...gradient,
    stops: [
      ...gradient.stops,
      { id, offset: position, color: colorAt(gradient.stops, position) },
    ],
  };
};

export const removeStop = (gradient: Gradient, id: string): Gradient =>
  gradient.stops.length <= MIN_STOPS
    ? gradient
    : { ...gradient, stops: gradient.stops.filter((stop) => stop.id !== id) };

const updateStop = (
  gradient: Gradient,
  id: string,
  patch: Partial<ColorStop>
): Gradient => ({
  ...gradient,
  stops: gradient.stops.map((stop) =>
    stop.id === id ? { ...stop, ...patch } : stop
  ),
});

export const moveStop = (gradient: Gradient, id: string, offset: number) =>
  updateStop(gradient, id, { offset: clamp01(offset) });

export const setStopColor = (gradient: Gradient, id: string, color: Rgba) =>
  updateStop(gradient, id, { color });
