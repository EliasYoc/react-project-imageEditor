import {
  getStrokeOutlinePoints,
  type StrokePoint as OutlinePoint,
} from "perfect-freehand";
import type { BrushStroke } from "./brushStroke";
import { distanceBetween, inkSpine, turnAt, type SpinePoint } from "./inkSpine";
import type { InkPreset } from "./presets";

type OutlineContext = Pick<
  CanvasRenderingContext2D,
  "beginPath" | "moveTo" | "quadraticCurveTo" | "closePath" | "fill"
> & { fillStyle: CanvasRenderingContext2D["fillStyle"] };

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

/**
 * Parte el eje en las esquinas y en las curvas más cerradas que la punta. Ahí
 * el contorno se cruzaría consigo mismo y saldrían muescas; en trozos con los
 * extremos redondos, la esquina sale redonda.
 */
const splitAtCorners = (spine: readonly SpinePoint[]) => {
  let piece = [spine[0]];
  const pieces = [piece];
  for (let i = 1; i < spine.length; i++) {
    const point = spine[i];
    piece.push(point);
    if (i === spine.length - 1) break;
    const turn = turnAt(spine[i - 1], point, spine[i + 1]);
    const shortest = Math.min(
      distanceBetween(spine[i - 1], point),
      distanceBetween(point, spine[i + 1])
    );
    if (turn > CORNER_TURN || turn * point.radius * TIGHT_CURVE > shortest) {
      piece = [point];
      pieces.push(piece);
    }
  }
  return pieces;
};

/** Contorno (polígono) de un trozo del eje, calculado por perfect-freehand. */
const pieceOutline = (piece: readonly SpinePoint[], size: number) => {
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
  }).map(([x, y]) => [x / scale, y / scale]);
};

/**
 * Los contornos del trazo, uno por trozo del eje (`splitAtCorners`): juntos
 * lo cubren. El trazo en curso también sale con su punta final, como quedaría
 * si se soltara ahí.
 */
export const inkOutlines = (stroke: BrushStroke, preset: InkPreset) =>
  splitAtCorners(inkSpine(stroke, preset)).map((piece) =>
    pieceOutline(piece, stroke.size)
  );

/**
 * Rellena el contorno con curvas entre los puntos medios (el método que
 * recomienda perfect-freehand: bordes suaves sin muchos puntos).
 */
const fillOutline = (ctx: OutlineContext, outline: readonly number[][]) => {
  if (outline.length < 3) return;
  const [first, second] = outline;
  ctx.beginPath();
  ctx.moveTo(first[0], first[1]);
  ctx.quadraticCurveTo(
    second[0],
    second[1],
    (first[0] + second[0]) / 2,
    (first[1] + second[1]) / 2
  );
  for (let i = 1; i < outline.length; i++) {
    const current = outline[i];
    const next = outline[(i + 1) % outline.length];
    ctx.quadraticCurveTo(
      current[0],
      current[1],
      (current[0] + next[0]) / 2,
      (current[1] + next[1]) / 2
    );
  }
  ctx.closePath();
  ctx.fill();
};

/** Pinta el trazo de tinta, opaco: la opacidad se aplica al componerlo. */
export const renderInk = (
  ctx: OutlineContext,
  stroke: BrushStroke,
  preset: InkPreset
) => {
  const { r, g, b } = stroke.color;
  ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
  for (const outline of inkOutlines(stroke, preset)) fillOutline(ctx, outline);
};
