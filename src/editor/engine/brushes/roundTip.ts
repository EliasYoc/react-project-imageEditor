import {
  getStrokeOutlinePoints,
  type StrokePoint as OutlinePoint,
} from "perfect-freehand";
import type { Point } from "../../model/types";
import { distanceBetween, turnAt, type SpinePoint } from "./inkSpine";
import type { InkContext, InkTip } from "./inkTip";

/** Giro (radianes) de un punto al siguiente que ya es una esquina. */
const CORNER_TURN = 0.5;
/** Una curva es cerrada si su radio no llega a esta proporción del de la punta. */
const TIGHT_CURVE = 1.25;
/**
 * Tamaño al que se calcula el contorno, que después se escala al del trazo.
 * perfect-freehand descarta los puntos de los últimos 3 px: con un pincel
 * fino, sin esto, se comería la punta.
 */
const OUTLINE_SIZE = 100;
/** Separación mínima entre los puntos del contorno, en proporción al tamaño. */
const OUTLINE_SPACING = 0.05;

/** El contorno de un trozo del eje, calculado por perfect-freehand. */
const outlineOf = (piece: readonly SpinePoint[], size: number): Point[] => {
  const scale = OUTLINE_SIZE / size;
  let runningLength = 0;
  const points = piece.map((point, i): OutlinePoint => {
    // Hacia atrás, hasta el punto anterior (en el primero, desde el segundo).
    const from = piece[Math.max(0, i - 1)];
    const to = piece[Math.max(1, i)] ?? point;
    const gap = distanceBetween(from, to);
    const distance = i > 0 ? gap * scale : 0;
    runningLength += distance;
    return {
      point: [point.x * scale, point.y * scale],
      // Con thinning 1, el radio es el tamaño por la presión.
      pressure: point.radius / size,
      vector: gap > 0 ? [(from.x - to.x) / gap, (from.y - to.y) / gap] : [0, 0],
      distance,
      runningLength,
    };
  });
  return getStrokeOutlinePoints(points, {
    size: OUTLINE_SIZE,
    thinning: 1,
    smoothing: OUTLINE_SPACING,
    simulatePressure: false,
    last: true,
  }).map(([x, y]) => ({ x: x / scale, y: y / scale }));
};

/**
 * Rellena un contorno con curvas entre los puntos medios (el método que
 * recomienda perfect-freehand: bordes suaves sin muchos puntos).
 */
const fillCurved = (ctx: InkContext, outline: readonly Point[]) => {
  if (outline.length < 3) return;
  const [first, second] = outline;
  ctx.beginPath();
  ctx.moveTo(first.x, first.y);
  ctx.quadraticCurveTo(
    second.x,
    second.y,
    (first.x + second.x) / 2,
    (first.y + second.y) / 2
  );
  for (let i = 1; i < outline.length; i++) {
    const current = outline[i];
    const next = outline[(i + 1) % outline.length];
    ctx.quadraticCurveTo(
      current.x,
      current.y,
      (current.x + next.x) / 2,
      (current.y + next.y) / 2
    );
  }
  ctx.closePath();
  ctx.fill();
};

/** Punta redonda, para un trazo de `size` de diámetro. */
export const createRoundTip = (size: number): InkTip => ({
  /**
   * En las esquinas y en las curvas más cerradas que la punta. Ahí el
   * contorno se cruzaría consigo mismo y saldrían muescas; en trozos con los
   * extremos redondos, la esquina sale redonda.
   */
  endsPiece(before, end, next) {
    const turn = turnAt(before, end, next);
    const shortest = Math.min(
      distanceBetween(before, end),
      distanceBetween(end, next)
    );
    return turn > CORNER_TURN || turn * end.radius * TIGHT_CURVE > shortest;
  },
  outline: (piece) => outlineOf(piece, size),
  fill(ctx, outlines) {
    for (const outline of outlines) fillCurved(ctx, outline);
  },
});
