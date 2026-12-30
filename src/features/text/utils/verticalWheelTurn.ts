import type { WheelEvent } from "react";

/** `WheelEvent.DOM_DELTA_LINE`: algunos navegadores miden la rueda en líneas. */
const LINE_MODE = 1;
const LINE_HEIGHT = 16;

/**
 * Cuánto gira la rueda de un ratón, en píxeles. Va de arriba abajo, y una fila
 * que se desliza de lado no se movería con ella. Null si ya va de lado (panel
 * táctil, Mayús + rueda): esa la desliza el navegador.
 */
export const verticalWheelTurn = ({
  deltaX,
  deltaY,
  deltaMode,
  shiftKey,
}: Pick<WheelEvent, "deltaX" | "deltaY" | "deltaMode" | "shiftKey">):
  number | null => {
  if (shiftKey || Math.abs(deltaX) >= Math.abs(deltaY)) return null;
  return deltaY * (deltaMode === LINE_MODE ? LINE_HEIGHT : 1);
};
