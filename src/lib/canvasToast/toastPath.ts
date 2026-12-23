import { PILL_HEIGHT } from "./toastLayout";

/** Radio de la curva que une la cápsula con la caja. */
const JOIN_RADIUS = 10;
/** Radio de las esquinas de la caja. */
const BODY_RADIUS = 18;

/** Dónde está cada parte de la silueta, en unidades de notificación. */
export interface ToastShape {
  /** Si se abre hacia arriba: la cápsula queda abajo. */
  opensUpward: boolean;
  /** El borde exterior de la cápsula: arriba si se abre hacia abajo y abajo si se abre hacia arriba. */
  edgeY: number;
  pillLeft: number;
  pillRight: number;
  /** La caja, que nunca es más estrecha que la cápsula. */
  bodyLeft: number;
  bodyRight: number;
  /** El alto de la caja en este momento (0: solo la cápsula). */
  bodyHeight: number;
}

/**
 * Traza la silueta: la cápsula del título y, unida con curvas suaves, la
 * caja de la descripción. Recorre el borde en un solo trazo, así que se
 * puede rellenar, perfilar o usar para recortar.
 */
export const traceToastPath = (
  ctx: CanvasRenderingContext2D,
  shape: ToastShape
) => {
  const { pillLeft, pillRight, bodyLeft, bodyRight, bodyHeight } = shape;
  // `y` cuenta desde el borde de la cápsula hacia dentro de la notificación.
  const toY = (y: number) =>
    shape.opensUpward ? shape.edgeY - y : shape.edgeY + y;
  const pillRadius = PILL_HEIGHT / 2;

  ctx.beginPath();
  if (bodyHeight < 0.5) {
    const top = Math.min(toY(0), toY(PILL_HEIGHT));
    ctx.roundRect(pillLeft, top, pillRight - pillLeft, PILL_HEIGHT, pillRadius);
    return;
  }

  const bottom = PILL_HEIGHT + bodyHeight;
  const radius = Math.min(
    BODY_RADIUS,
    bodyHeight / 2,
    (bodyRight - bodyLeft) / 2
  );
  const extraRight = bodyRight - pillRight;
  const extraLeft = pillLeft - bodyLeft;

  ctx.moveTo(pillLeft + pillRadius, toY(0));
  ctx.lineTo(pillRight - pillRadius, toY(0));
  ctx.arcTo(pillRight, toY(0), pillRight, toY(pillRadius), pillRadius);
  if (extraRight > 0.5) {
    const join = Math.min(JOIN_RADIUS, extraRight, pillRadius);
    const corner = Math.max(0, Math.min(radius, extraRight - join));
    ctx.lineTo(pillRight, toY(PILL_HEIGHT - join));
    ctx.quadraticCurveTo(
      pillRight,
      toY(PILL_HEIGHT),
      pillRight + join,
      toY(PILL_HEIGHT)
    );
    ctx.lineTo(bodyRight - corner, toY(PILL_HEIGHT));
    if (corner > 0) {
      ctx.arcTo(
        bodyRight,
        toY(PILL_HEIGHT),
        bodyRight,
        toY(PILL_HEIGHT + corner),
        corner
      );
    }
  }
  ctx.lineTo(bodyRight, toY(bottom - radius));
  ctx.arcTo(bodyRight, toY(bottom), bodyRight - radius, toY(bottom), radius);
  ctx.lineTo(bodyLeft + radius, toY(bottom));
  ctx.arcTo(bodyLeft, toY(bottom), bodyLeft, toY(bottom - radius), radius);
  if (extraLeft > 0.5) {
    const join = Math.min(JOIN_RADIUS, extraLeft, pillRadius);
    const corner = Math.max(0, Math.min(radius, extraLeft - join));
    ctx.lineTo(bodyLeft, toY(PILL_HEIGHT + corner));
    if (corner > 0) {
      ctx.arcTo(
        bodyLeft,
        toY(PILL_HEIGHT),
        bodyLeft + corner,
        toY(PILL_HEIGHT),
        corner
      );
    }
    ctx.lineTo(pillLeft - join, toY(PILL_HEIGHT));
    ctx.quadraticCurveTo(
      pillLeft,
      toY(PILL_HEIGHT),
      pillLeft,
      toY(PILL_HEIGHT - join)
    );
  }
  ctx.lineTo(pillLeft, toY(pillRadius));
  ctx.arcTo(pillLeft, toY(0), pillLeft + pillRadius, toY(0), pillRadius);
  ctx.closePath();
};
