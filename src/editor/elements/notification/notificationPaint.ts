import {
  TOAST_KIND_TONES,
  toastColors,
} from "../../../lib/canvasToast/toastColors";
import {
  layoutToast,
  toastFont,
  type MeasureText,
} from "../../../lib/canvasToast/toastLayout";
import type { NotificationElement } from "../../model/types";
import { ensureFont, isFontReady } from "../fontLoader";
import { getFont } from "../fonts";

/** La letra de las notificaciones: Rubik, en los pesos del título y del texto. */
const NOTIFICATION_FONT = { id: "rubik", weights: [400, 600] } as const;
export const NOTIFICATION_FONT_FAMILY = getFont(NOTIFICATION_FONT.id).family;

/** Las fuentes de las notificaciones ya se pueden usar para medir y pintar. */
export const areNotificationFontsReady = () =>
  NOTIFICATION_FONT.weights.every((weight) =>
    isFontReady(NOTIFICATION_FONT.id, weight)
  );

/**
 * Descarga las fuentes de las notificaciones. Hay que esperarlas antes de
 * medir: si no, el texto se mide con la fuente de reserva.
 */
export const ensureNotificationFonts = () =>
  Promise.all(
    NOTIFICATION_FONT.weights.map((weight) =>
      ensureFont(NOTIFICATION_FONT.id, weight)
    )
  );

let measuringContext: CanvasRenderingContext2D | null = null;

const measureNotificationText: MeasureText = (text, role) => {
  measuringContext ??= document.createElement("canvas").getContext("2d");
  if (!measuringContext) {
    throw new Error("Sin canvas 2D para medir la notificación");
  }
  measuringContext.font = toastFont(role, NOTIFICATION_FONT_FAMILY);
  return measuringContext.measureText(text).width;
};

/** Las medidas de la notificación, con su fuente (ver `layoutToast`). */
export const notificationLayout = (
  element: Pick<
    NotificationElement,
    "kind" | "anchor" | "title" | "description" | "isLoading" | "loadingText"
  >
) => layoutToast(element, measureNotificationText);

/** El color del icono y del título: su tono, en el fondo que lleva. */
export const notificationToneColor = ({
  kind,
  tone,
  theme,
}: Pick<NotificationElement, "kind" | "tone" | "theme">) =>
  TOAST_KIND_TONES[kind][tone][theme];

export const notificationColors = (
  element: Pick<NotificationElement, "kind" | "tone" | "theme">
) =>
  toastColors({
    kind: element.kind,
    theme: element.theme,
    accent: notificationToneColor(element),
  });
