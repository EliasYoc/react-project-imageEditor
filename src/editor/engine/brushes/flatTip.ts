import type { Point } from "../../model/types";
import type { SpinePoint } from "./inkSpine";
import type { InkTip } from "./inkTip";
import type { FlatTip } from "./presets";

/** Radio de las esquinas de la punta, en proporción a su alto. */
const CORNER_RADIUS = 0.2;
/** Con cuántos puntos se dibuja cada esquina redondeada. */
const CORNER_POINTS = 5;

/** Hacia dónde está cada esquina, girando de la derecha hacia abajo. */
const CORNERS = [
  { x: 1, y: 1 },
  { x: -1, y: 1 },
  { x: -1, y: -1 },
  { x: 1, y: -1 },
];

/**
 * El contorno de la punta, centrada en el origen y ya girada: un rectángulo
 * de ancho 2 (un radio a cada lado) con las esquinas redondeadas.
 */
const tipOutline = ({ ratio, angle }: FlatTip): Point[] => {
  const cornerRadius = 2 * ratio * CORNER_RADIUS;
  const tilt = (angle * Math.PI) / 180;
  const cos = Math.cos(tilt);
  const sin = Math.sin(tilt);
  return CORNERS.flatMap((corner, quarter) =>
    Array.from({ length: CORNER_POINTS }, (_, step) => {
      const turn = ((quarter + step / (CORNER_POINTS - 1)) * Math.PI) / 2;
      const x = corner.x * (1 - cornerRadius) + cornerRadius * Math.cos(turn);
      const y =
        corner.y * (ratio - cornerRadius) + cornerRadius * Math.sin(turn);
      return { x: x * cos - y * sin, y: x * sin + y * cos };
    })
  );
};

/** Los dos puntos de la punta (sus índices) que marcan los lados del trazo. */
interface Sides {
  right: number;
  left: number;
}

/** Los que quedan más a la derecha y más a la izquierda al ir de `from` a `to`. */
const sidesOf = (tip: readonly Point[], from: Point, to: Point): Sides => {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  let right = 0;
  let left = 0;
  let most = -Infinity;
  let least = Infinity;
  tip.forEach(({ x, y }, index) => {
    const offset = dx * y - dy * x;
    if (offset > most) {
      most = offset;
      right = index;
    }
    if (offset < least) {
      least = offset;
      left = index;
    }
  });
  return { right, left };
};

/**
 * Punta plana. El trazo es la zona que barre al recorrer el eje: mientras los
 * lados los marcan los mismos dos puntos de la punta, un polígono. Con la
 * punta estampada muchas veces, los lados salían dentados.
 */
export const createFlatTip = (shape: FlatTip): InkTip => {
  const tip = tipOutline(shape);
  const place = (center: SpinePoint, index: number): Point => ({
    x: center.x + tip[index].x * center.radius,
    y: center.y + tip[index].y * center.radius,
  });
  /** El borde de la punta puesta en `center`, entre dos de sus puntos. */
  const edgeBetween = (center: SpinePoint, from: number, to: number) => {
    const previous = (index: number) => (index + tip.length - 1) % tip.length;
    const edge: Point[] = [];
    for (let i = previous(from); i !== to; i = previous(i)) {
      edge.push(place(center, i));
    }
    return edge;
  };

  return {
    endsPiece(before, end, next) {
      const current = sidesOf(tip, before, end);
      const following = sidesOf(tip, end, next);
      return (
        current.right !== following.right || current.left !== following.left
      );
    },
    /** Un lado de ida, la punta al final, el otro lado de vuelta y la punta al principio. */
    outline(piece) {
      const start = piece[0];
      if (piece.length === 1) return tip.map((_, index) => place(start, index));
      const { right, left } = sidesOf(tip, start, piece[1]);
      return [
        ...piece.map((center) => place(center, right)),
        ...edgeBetween(piece[piece.length - 1], right, left),
        ...piece.map((center) => place(center, left)).reverse(),
        ...edgeBetween(start, left, right),
      ];
    },
    /**
     * Todos de una vez: los contornos giran en el mismo sentido, así que
     * donde se solapan no quedan huecos ni bordes más marcados.
     */
    fill(ctx, outlines) {
      ctx.beginPath();
      for (const [first, ...rest] of outlines) {
        ctx.moveTo(first.x, first.y);
        for (const { x, y } of rest) ctx.lineTo(x, y);
        ctx.closePath();
      }
      ctx.fill();
    },
  };
};
