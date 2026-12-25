import type { Point, StrokePoint } from "../../model/types";
import type { BrushStroke } from "./brushStroke";
import type { InkPreset } from "./presets";
import { pressureFactor } from "./pressure";
import {
  createSmoothPathState,
  fewestSteps,
  smoothPath,
  type SmoothPathState,
} from "./smoothPath";

/** Un punto del eje del trazo: el centro de la punta y su radio. */
export interface SpinePoint extends Point {
  radius: number;
}

/**
 * Cuánto se suaviza el recorrido, para quitar los escalones del ratón (sus
 * coordenadas son enteras). En proporción al tamaño, para que una línea fina
 * conserve el detalle, y con un máximo (px), para que un pincel grande no se
 * coma las esquinas.
 */
const PATH_SMOOTHING = 0.25;
const MAX_PATH_SMOOTHING = 4;
/**
 * Cuánto se suaviza la presión, en tamaños de pincel: el grosor cambia poco a
 * poco, sin bultos.
 */
const PRESSURE_SMOOTHING = 0.5;
/**
 * Lo que llega después ya no mueve un punto que queda a esta distancia de la
 * punta, en veces lo que se suaviza: lo que falta es una parte de cada 20 000.
 */
const SETTLED_REACH = 10;
/** Lo más que se separa de la curva su versión con menos puntos (px). */
const MAX_DEVIATION = 0.05;

export const distanceBetween = (a: Point, b: Point) =>
  Math.hypot(b.x - a.x, b.y - a.y);

/** Cuánto gira el recorrido en `corner`, en radianes (0 = sigue recto). */
export const turnAt = (before: Point, corner: Point, after: Point) => {
  const inX = corner.x - before.x;
  const inY = corner.y - before.y;
  const outX = after.x - corner.x;
  const outY = after.y - corner.y;
  return Math.abs(Math.atan2(inX * outY - inY * outX, inX * outX + inY * outY));
};

/** Un punto del recorrido que aún puede cambiar con los que lleguen. */
interface OpenPoint {
  /** Por donde pasó el puntero. */
  raw: StrokePoint;
  /** Suavizado de ida, desde el principio del trazo. */
  forward: StrokePoint;
  /** Distancia al punto anterior. */
  gap: number;
}

/** Hasta dónde se nota un punto en los demás al suavizar, en píxeles. */
interface Reach {
  path: number;
  pressure: number;
}

/** `point` acercado a su vecino, ya suavizado: más, cuanto más juntos. */
const pulled = (
  point: StrokePoint,
  neighbor: StrokePoint,
  gap: number,
  reach: Reach
): StrokePoint => {
  const pull = Math.exp(-gap / reach.path);
  const pressurePull = Math.exp(-gap / reach.pressure);
  return {
    x: point.x + (neighbor.x - point.x) * pull,
    y: point.y + (neighbor.y - point.y) * pull,
    pressure:
      point.pressure + (neighbor.pressure - point.pressure) * pressurePull,
  };
};

/** La pasada de ida: el siguiente punto del recorrido, suavizado. */
const openPoint = (
  raw: StrokePoint,
  previous: OpenPoint | undefined,
  reach: Reach
): OpenPoint => {
  if (!previous) return { raw, forward: raw, gap: 0 };
  const gap = distanceBetween(previous.raw, raw);
  return { raw, forward: pulled(raw, previous.forward, gap, reach), gap };
};

/**
 * La pasada de vuelta, desde la punta: con las dos, lo suavizado no se
 * retrasa. Los extremos del trazo no se mueven: empieza y acaba donde el
 * puntero.
 */
const relaxBackward = (
  open: readonly OpenPoint[],
  hasStart: boolean,
  reach: Reach
) => {
  const last = open.length - 1;
  const path = new Array<StrokePoint>(open.length);
  for (let i = last; i >= 0; i--) {
    const { raw, forward } = open[i];
    const relaxed =
      i === last
        ? forward
        : pulled(forward, path[i + 1], open[i + 1].gap, reach);
    const isEnd = i === last || (i === 0 && hasStart);
    path[i] = isEnd ? { ...relaxed, x: raw.x, y: raw.y } : relaxed;
  }
  return path;
};

/** Lo que falta hasta el final del recorrido, desde cada punto. */
const distancesToEnd = (path: readonly Point[]) => {
  const left = new Array<number>(path.length).fill(0);
  for (let i = path.length - 2; i >= 0; i--) {
    left[i] = left[i + 1] + distanceBetween(path[i], path[i + 1]);
  }
  return left;
};

/** Por dónde va `simplifyPath`. */
interface SimplifyState {
  /** El último punto que se quedó. */
  kept: StrokePoint | null;
  /** Los dos últimos que llegaron: si el segundo sobra, lo dirá el siguiente. */
  before: StrokePoint | null;
  candidate: StrokePoint | null;
  /** Lo que mide y lo que gira el recorrido desde `kept` hasta `before`. */
  length: number;
  turn: number;
}

/**
 * Quita los puntos que no cambian la forma: en una recta deja uno cada
 * `longest`, y en una curva, los que hagan falta para no separarse de ella.
 * Entre dos puntos, la recta se separa de la curva una octava parte de su
 * largo por lo que gira.
 */
const simplifyPath = (
  state: SimplifyState,
  path: readonly StrokePoint[],
  longest: number,
  isFinal: boolean
) => {
  const points: StrokePoint[] = [];
  const keep = (point: StrokePoint) => {
    points.push(point);
    state.kept = point;
    state.length = 0;
    state.turn = 0;
  };
  for (const next of path) {
    const { before, candidate } = state;
    if (!candidate) keep(next);
    if (before && candidate) {
      state.length += distanceBetween(before, candidate);
      state.turn += turnAt(before, candidate, next);
      const reached = state.length + distanceBetween(candidate, next);
      if (reached * state.turn > 8 * MAX_DEVIATION || reached > longest) {
        keep(candidate);
      }
    }
    state.before = candidate;
    state.candidate = next;
  }
  const { kept, candidate } = state;
  if (isFinal && kept && candidate && distanceBetween(kept, candidate) > 0) {
    keep(candidate);
  }
  return points;
};

/** Por dónde va `extendSpine`. */
export interface SpineState {
  path: SmoothPathState;
  /** El recorrido que aún puede cambiar, hasta la punta. */
  open: OpenPoint[];
  /** Lo que creció el recorrido desde la última vez que se fijó una parte. */
  growth: number;
  /** Si ya hay una parte fijada (`open` no empieza donde el trazo). */
  hasSettled: boolean;
  simplify: SimplifyState;
}

export const createSpineState = (): SpineState => ({
  path: createSmoothPathState(),
  open: [],
  growth: 0,
  hasSettled: false,
  simplify: { kept: null, before: null, candidate: null, length: 0, turn: 0 },
});

export const forkSpineState = (state: SpineState): SpineState => ({
  ...state,
  path: { ...state.path },
  open: [...state.open],
  simplify: { ...state.simplify },
});

/**
 * El eje del trazo: por dónde pasa la punta y con qué radio, que depende de
 * la presión y baja a 0 en la punta afilada del final. En un trazo corto, esa
 * punta es más corta: un toque deja un punto entero, del tamaño del pincel.
 *
 * Es incremental, como `smoothPath`: devuelve la parte del eje que ya no va a
 * cambiar y, con `isFinal`, también el resto. Se fija por tramos que solo
 * dependen del recorrido: por partes o de una vez sale el mismo eje.
 */
export const extendSpine = (
  stroke: BrushStroke,
  preset: InkPreset,
  state: SpineState,
  points: readonly StrokePoint[],
  isFinal: boolean
): SpinePoint[] => {
  const { size } = stroke;
  const reach: Reach = {
    path: Math.min(size * PATH_SMOOTHING, MAX_PATH_SMOOTHING),
    pressure: size * PRESSURE_SMOOTHING,
  };
  const longestTaper = size * preset.taperEnd;
  const settledDistance = Math.max(
    SETTLED_REACH * reach.path,
    SETTLED_REACH * reach.pressure,
    longestTaper + size
  );
  const longest = Math.max(4, size / 2);
  const steps = fewestSteps(MAX_DEVIATION, longest);

  const toSpinePoint = ({ x, y, pressure }: StrokePoint): SpinePoint => {
    const width =
      size * pressureFactor(pressure, preset.sizePressure, stroke.hasPressure);
    return { x, y, radius: width / 2 };
  };

  const spine: SpinePoint[] = [];

  for (const raw of smoothPath(state.path, points, isFinal, steps)) {
    const { open } = state;
    const point = openPoint(raw, open[open.length - 1], reach);
    open.push(point);
    state.growth += point.gap;
    if (state.growth < settledDistance) continue;
    state.growth = 0;
    const path = relaxBackward(open, !state.hasSettled, reach);
    const settled = distancesToEnd(path).findIndex(
      (left) => left < settledDistance
    );
    if (settled === 0) continue;
    const fixed = path.slice(0, settled);
    spine.push(
      ...simplifyPath(state.simplify, fixed, longest, false).map(toSpinePoint)
    );
    state.open = open.slice(settled);
    state.hasSettled = true;
  }
  if (!isFinal || !state.open.length) return spine;

  const rest = relaxBackward(state.open, !state.hasSettled, reach);
  const ending = simplifyPath(state.simplify, rest, longest, true);
  const left = distancesToEnd(ending);
  // Con una parte ya fijada, el trazo es más largo que la punta más larga.
  const taper = state.hasSettled
    ? longestTaper
    : Math.min(Math.max(0, left[0] - size), longestTaper);
  ending.forEach((point, i) => {
    const { x, y, radius } = toSpinePoint(point);
    const sharpness = left[i] < taper ? 1 - (1 - left[i] / taper) ** 3 : 1;
    spine.push({ x, y, radius: radius * sharpness });
  });
  return spine;
};
