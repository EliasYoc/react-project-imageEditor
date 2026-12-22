import type { StrokePoint } from "../../model/types";

/** En cuántos tramos rectos se parte la curva a → b con control c. */
type CurveSteps = (a: StrokePoint, c: StrokePoint, b: StrokePoint) => number;

const controlLength = (a: StrokePoint, c: StrokePoint, b: StrokePoint) =>
  Math.hypot(c.x - a.x, c.y - a.y) + Math.hypot(b.x - c.x, b.y - c.y);

/** Longitud máxima de cada tramo recto en un recorrido denso. */
const MAX_STEP = 2;

/**
 * Un recorrido denso, para repartir sellos por él. Con t en pasos iguales, la
 * longitud de cada tramo varía hasta el doble (p. ej. si el control coincide
 * con un extremo): por eso el doble de pasos.
 */
const denseSteps: CurveSteps = (a, c, b) =>
  Math.ceil((2 * controlLength(a, c, b)) / MAX_STEP);

/**
 * Los tramos justos para no separarse de la curva más de `deviation` px, de
 * como mucho `longest` px cada uno. Para lo que se calcula a partir del
 * recorrido entero, y no punto a punto: el contorno de la tinta.
 */
export const fewestSteps =
  (deviation: number, longest: number): CurveSteps =>
  (a, c, b) => {
    const bend = Math.hypot(a.x - 2 * c.x + b.x, a.y - 2 * c.y + b.y);
    return Math.max(
      Math.ceil(Math.sqrt(bend / (4 * deviation))),
      Math.ceil(controlLength(a, c, b) / longest)
    );
  };

export interface SmoothPathState {
  /** Último punto recibido (control de la siguiente curva). */
  previous: StrokePoint | null;
  /** Hasta dónde llega lo ya emitido. */
  cursor: StrokePoint | null;
}

export const createSmoothPathState = (): SmoothPathState => ({
  previous: null,
  cursor: null,
});

const midpoint = (a: StrokePoint, b: StrokePoint): StrokePoint => ({
  x: (a.x + b.x) / 2,
  y: (a.y + b.y) / 2,
  pressure: (a.pressure + b.pressure) / 2,
});

const isSamePlace = (a: StrokePoint, b: StrokePoint) =>
  a.x === b.x && a.y === b.y;

/** Puntos de la curva cuadrática a → b con control c (sin incluir a). */
const flattenQuadratic = (
  a: StrokePoint,
  c: StrokePoint,
  b: StrokePoint,
  curveSteps: CurveSteps,
  out: StrokePoint[]
) => {
  const steps = Math.max(1, curveSteps(a, c, b));
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const u = 1 - t;
    out.push({
      x: u * u * a.x + 2 * u * t * c.x + t * t * b.x,
      y: u * u * a.y + 2 * u * t * c.y + t * t * b.y,
      pressure: a.pressure + (b.pressure - a.pressure) * t,
    });
  }
};

/**
 * Convierte los puntos del trazo en un recorrido suave: curvas cuadráticas
 * entre los puntos medios (el mismo criterio que la línea legacy), aproximadas
 * con tramos rectos (cuántos, lo dice `curveSteps`).
 *
 * Es incremental: cada curva se emite cuando llega el punto siguiente, así que
 * el trazo en curso va medio tramo por detrás. Con `isFinal` se emite el
 * último tramo hasta el punto final. Procesar los puntos por partes da
 * exactamente el mismo recorrido que de una vez.
 *
 * Un punto repetido es el pincel quieto (`buildsUp`): el recorrido llega hasta
 * él y también lo repite.
 */
export const smoothPath = (
  state: SmoothPathState,
  points: readonly StrokePoint[],
  isFinal: boolean,
  curveSteps: CurveSteps = denseSteps
): StrokePoint[] => {
  const out: StrokePoint[] = [];
  for (const point of points) {
    if (!state.previous || !state.cursor) {
      out.push(point);
      state.previous = point;
      state.cursor = point;
      continue;
    }
    if (isSamePlace(point, state.previous)) {
      if (!isSamePlace(point, state.cursor)) out.push(state.previous);
      out.push(point);
      state.previous = point;
      state.cursor = point;
      continue;
    }
    const middle = midpoint(state.previous, point);
    flattenQuadratic(state.cursor, state.previous, middle, curveSteps, out);
    state.cursor = middle;
    state.previous = point;
  }
  if (isFinal && state.previous && state.cursor !== state.previous) {
    out.push(state.previous);
    state.cursor = state.previous;
  }
  return out;
};
