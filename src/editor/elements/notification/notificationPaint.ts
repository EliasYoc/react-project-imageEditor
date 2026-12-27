import {
  TOAST_KIND_TONES,
  toastColors,
  toneVariant,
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

type ToneFields = Pick<
  NotificationElement,
  "kind" | "tone" | "theme" | "hasColorBackground"
>;

/**
 * Si su tono se ve en algún sitio. «Ninguno» no tiene icono y su título va del
 * color del texto: solo tiene color si va en el fondo.
 */
export const hasVisibleTone = ({
  kind,
  hasColorBackground,
}: Pick<ToneFields, "kind" | "hasColorBackground">) =>
  kind !== "none" || hasColorBackground;

/**
 * El color de su tono que se ve: el del icono y el título o, con color de
 * fondo, el del fondo (ver `toneVariant`).
 */
export const notificationToneColor = ({
  kind,
  tone,
  theme,
  hasColorBackground,
}: ToneFields) =>
  TOAST_KIND_TONES[kind][tone][toneVariant(theme, hasColorBackground)];

export const notificationColors = (element: ToneFields) =>
  toastColors({
    kind: element.kind,
    theme: element.theme,
    hasColorBackground: element.hasColorBackground,
    accent: notificationToneColor(element),
  });
