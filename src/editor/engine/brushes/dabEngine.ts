import type { StrokePoint } from "../../model/types";
import { driftAngle } from "./angleDrift";
import type { BrushStroke } from "./brushStroke";
import type { DabParams } from "./presets";
import { pressureFactor } from "./pressure";
import { createRandom, type Random } from "./random";
import {
  createSmoothPathState,
  smoothPath,
  type SmoothPathState,
} from "./smoothPath";

/** Un sello: dónde, de qué tamaño, con qué opacidad y con qué giro. */
export interface Dab {
  x: number;
  y: number;
  /** Diámetro en píxeles del documento. */
  size: number;
  /** Opacidad del sello (flujo × presión × variación). */
  alpha: number;
  /** Giro en radianes. */
  angle: number;
  /** Presión en ese punto del recorrido (0–1). */
  pressure: number;
  /**
   * Hacia dónde va el recorrido en ese punto, en radianes (0 en el primer
   * sello y con el pincel quieto). El motor de grano gira la punta con el
   * trazo.
   */
  heading: number;
  /** Si es el primero del trazo, donde se posa el pincel. */
  isFirst: boolean;
  /**
   * Semilla propia del sello (las partículas la usan para sus puntos). Así el
   * orden en que se dibujan los sellos no altera la secuencia aleatoria.
   */
  seed: number;
}

export interface DabState {
  path: SmoothPathState;
  /** Último punto del recorrido procesado. */
  last: StrokePoint | null;
  /** Distancia recorrida desde el último sello. */
  travelled: number;
  /** Distancia recorrida hasta `last`, desde el principio del trazo. */
  distance: number;
  /** Distancia hasta el siguiente sello (depende del tamaño del último). */
  next: number;
  random: Random;
}

/** Espaciado mínimo entre sellos, en píxeles del documento. */
export const MIN_SPACING = 0.5;

export const createDabState = (
  stroke: Pick<BrushStroke, "seed">
): DabState => ({
  path: createSmoothPathState(),
  last: null,
  travelled: 0,
  distance: 0,
  next: 0,
  random: createRandom(stroke.seed),
});

/** Copia del estado: seguir por ella no cambia el original. */
export const forkDabState = (state: DabState): DabState => ({
  ...state,
  path: { ...state.path },
  random: state.random.fork(),
});

const baseSize = (stroke: BrushStroke, preset: DabParams, pressure: number) =>
  stroke.size *
  pressureFactor(pressure, preset.sizePressure, stroke.hasPressure);

const spacingAt = (stroke: BrushStroke, preset: DabParams, pressure: number) =>
  Math.max(MIN_SPACING, preset.spacing * baseSize(stroke, preset, pressure));

/** Dónde va un sello en el recorrido. */
interface DabSpot {
  point: StrokePoint;
  /** Hacia dónde va el recorrido ahí (0 en el primer sello o quieto). */
  heading: number;
  /** Distancia recorrida desde el principio del trazo. */
  distance: number;
  isFirst: boolean;
}

/** El giro de la punta: el fijo, el que va cambiando poco a poco y el de este sello. */
const dabAngle = (
  stroke: BrushStroke,
  preset: DabParams,
  distance: number,
  rAngle: number
) =>
  (preset.angle * Math.PI) / 180 +
  (preset.angleDrift
    ? driftAngle(preset.angleDrift, stroke.seed, distance, stroke.size)
    : 0) +
  preset.jitter.angle * Math.PI * (rAngle * 2 - 1);

/**
 * Crea el sello en un punto del recorrido aplicando presión y variación.
 * Consume SIEMPRE la misma cantidad de números aleatorios (aunque la variación
 * sea 0): así la secuencia no depende de los parámetros y el trazo es
 * reproducible.
 */
const makeDab = (
  stroke: BrushStroke,
  preset: DabParams,
  { point, heading, distance, isFirst }: DabSpot,
  random: Random
): Dab => {
  const { jitter } = preset;
  const rSize = random();
  const rAngle = random();
  const rScatterDistance = random();
  const rScatterAngle = random();
  const rOpacity = random();
  const seed = Math.floor(random() * 2 ** 32) >>> 0;

  const size = Math.max(
    0.5,
    baseSize(stroke, preset, point.pressure) *
      (1 + jitter.size * (rSize * 2 - 1))
  );
  const scatter = jitter.scatter * size * rScatterDistance;
  const scatterAngle = rScatterAngle * Math.PI * 2;
  const alpha =
    preset.flow *
    pressureFactor(point.pressure, preset.opacityPressure, stroke.hasPressure) *
    (1 - jitter.opacity * rOpacity);

  return {
    x: point.x + Math.cos(scatterAngle) * scatter,
    y: point.y + Math.sin(scatterAngle) * scatter,
    size,
    alpha,
    angle: dabAngle(stroke, preset, distance, rAngle),
    pressure: point.pressure,
    heading,
    isFirst,
    seed,
  };
};

/**
 * Sellos que corresponden a `points` (los nuevos puntos del trazo).
 *
 * Recorre el camino suavizado y pone un sello cada `spacing × tamaño`. Es
 * incremental: con el mismo estado, procesar los puntos por partes da
 * exactamente los mismos sellos que de una vez (incluida la variación
 * aleatoria, porque el generador avanza sello a sello).
 *
 * Con `buildsUp`, un punto repetido es el pincel quieto: un sello más ahí.
 */
export const planDabs = (
  stroke: BrushStroke,
  preset: DabParams,
  state: DabState,
  points: readonly StrokePoint[],
  isFinal: boolean
): Dab[] => {
  const dabs: Dab[] = [];
  for (const point of smoothPath(state.path, points, isFinal)) {
    const last = state.last;
    const dx = last ? point.x - last.x : 0;
    const dy = last ? point.y - last.y : 0;
    const distance = Math.hypot(dx, dy);
    if (!last || (distance === 0 && preset.buildsUp)) {
      const spot = {
        point,
        heading: 0,
        distance: state.distance,
        isFirst: !last,
      };
      dabs.push(makeDab(stroke, preset, spot, state.random));
      state.last = point;
      state.next = spacingAt(stroke, preset, point.pressure);
      state.travelled = 0;
      continue;
    }

    const heading = Math.atan2(dy, dx);
    let position = 0;
    let need = state.next - state.travelled;
    while (position + need <= distance) {
      position += need;
      const t = distance === 0 ? 0 : position / distance;
      const at: StrokePoint = {
        x: last.x + dx * t,
        y: last.y + dy * t,
        pressure: last.pressure + (point.pressure - last.pressure) * t,
      };
      const spot = {
        point: at,
        heading,
        distance: state.distance + position,
        isFirst: false,
      };
      dabs.push(makeDab(stroke, preset, spot, state.random));
      state.next = spacingAt(stroke, preset, at.pressure);
      state.travelled = 0;
      need = state.next;
    }
    state.travelled += distance - position;
    state.distance += distance;
    state.last = point;
  }
  return dabs;
};
