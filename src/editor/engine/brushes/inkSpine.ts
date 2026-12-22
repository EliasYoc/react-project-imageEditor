import type { Point, StrokePoint } from "../../model/types";
import type { BrushStroke } from "./brushStroke";
import type { InkPreset } from "./presets";
import { createSmoothPathState, fewestSteps, smoothPath } from "./smoothPath";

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

/**
 * Suaviza el recorrido y la presión. Pasa dos veces, de ida y de vuelta: así
 * lo suavizado no se retrasa. Los extremos no se mueven: el trazo empieza y
 * acaba donde el puntero.
 */
const relaxPath = (path: readonly StrokePoint[], size: number) => {
  const pathReach = Math.min(size * PATH_SMOOTHING, MAX_PATH_SMOOTHING);
  const pressureReach = size * PRESSURE_SMOOTHING;
  const relaxed = path.map((point) => ({ ...point }));
  /** Acerca un punto a su vecino, ya suavizado: más, cuanto más juntos. */
  const follow = (index: number, neighbor: number) => {
    const gap = distanceBetween(path[index], path[neighbor]);
    const pull = Math.exp(-gap / pathReach);
    const point = relaxed[index];
    const target = relaxed[neighbor];
    point.x += (target.x - point.x) * pull;
    point.y += (target.y - point.y) * pull;
    point.pressure +=
      (target.pressure - point.pressure) * Math.exp(-gap / pressureReach);
  };
  const last = path.length - 1;
  for (let i = 1; i <= last; i++) follow(i, i - 1);
  relaxed[last].x = path[last].x;
  relaxed[last].y = path[last].y;
  for (let i = last - 1; i >= 0; i--) follow(i, i + 1);
  relaxed[0].x = path[0].x;
  relaxed[0].y = path[0].y;
  return relaxed;
};

/**
 * Quita los puntos que no cambian la forma: en una recta deja uno cada
 * `longest`, y en una curva, los que hagan falta para no separarse de ella.
 * Entre dos puntos, la recta se separa de la curva una octava parte de su
 * largo por lo que gira.
 */
const simplifyPath = (path: readonly StrokePoint[], longest: number) => {
  let kept = path[0];
  const points = [kept];
  let length = 0;
  let turn = 0;
  for (let i = 2; i < path.length; i++) {
    const point = path[i - 1];
    length += distanceBetween(path[i - 2], point);
    turn += turnAt(path[i - 2], point, path[i]);
    const next = length + distanceBetween(point, path[i]);
    if (next * turn > 8 * MAX_DEVIATION || next > longest) {
      kept = point;
      points.push(kept);
      length = 0;
      turn = 0;
    }
  }
  const end = path[path.length - 1];
  if (distanceBetween(kept, end) > 0) points.push(end);
  return points;
};

/**
 * El eje del trazo: por dónde pasa la punta y con qué radio, que depende de
 * la presión y baja a 0 en la punta afilada del final. En un trazo corto, esa
 * punta es más corta: un toque deja un punto entero, del tamaño del pincel.
 */
export const inkSpine = (
  stroke: BrushStroke,
  preset: InkPreset
): SpinePoint[] => {
  const { size } = stroke;
  const longest = Math.max(4, size / 2);
  const smooth = smoothPath(
    createSmoothPathState(),
    stroke.points,
    true,
    fewestSteps(MAX_DEVIATION, longest)
  );
  const path = simplifyPath(relaxPath(smooth, size), longest);
  let length = 0;
  const travelled = path.map((point, i) => {
    if (i > 0) length += distanceBetween(path[i - 1], point);
    return length;
  });
  const taper = Math.min(Math.max(0, length - size), preset.taperEnd * size);
  return path.map(({ x, y, pressure }, i) => {
    const left = length - travelled[i];
    const sharpness = left < taper ? 1 - (1 - left / taper) ** 3 : 1;
    const width = size * (1 - preset.thinning * (1 - 2 * pressure));
    return { x, y, radius: (width / 2) * sharpness };
  });
};
