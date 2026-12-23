import { TOAST_WIDTH } from "../../../lib/canvasToast/toastSizes";
import type { ToastAnchor } from "../../../lib/canvasToast/toastTypes";
import type { Size } from "../../model/types";

/**
 * El ancho de la primera notificación: el 70 % del lado más corto del
 * documento (en uno vertical, del ancho; en uno apaisado, del alto, para que
 * no tape media imagen).
 */
const FIRST_WIDTH_RATIO = 0.7;
/** El margen de las posiciones, respecto al lado más corto del documento. */
const MARGIN_RATIO = 0.04;

/** La escala de la primera notificación (`FIRST_WIDTH_RATIO`). */
export const firstNotificationScale = ({ width, height }: Size) =>
  (FIRST_WIDTH_RATIO * Math.min(width, height)) / TOAST_WIDTH;

/**
 * Dónde va una notificación de `scale` puesta en `anchor`, sin girar: su
 * esquina del lado de la cápsula (ver `NotificationElement`), a un margen
 * del borde del documento.
 */
export const notificationPlacement = (
  anchor: ToastAnchor,
  { width, height }: Size,
  scale: number
) => {
  const margin = MARGIN_RATIO * Math.min(width, height);
  const frameWidth = TOAST_WIDTH * scale;
  const [vertical, horizontal] = anchor.split("-");
  const x =
    horizontal === "left"
      ? margin
      : horizontal === "right"
        ? width - margin - frameWidth
        : (width - frameWidth) / 2;
  return { x, y: vertical === "top" ? margin : height - margin, rotation: 0 };
};

/** Si se abre hacia arriba: la cápsula queda abajo. */
export const opensUpward = (anchor: ToastAnchor) => anchor.startsWith("bottom");
