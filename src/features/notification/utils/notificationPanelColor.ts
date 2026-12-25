import { notificationToneColor } from "../../../editor/elements/notification/notificationPaint";
import type { NotificationElement } from "../../../editor/model/types";

/**
 * El color de una notificación en su panel, que es oscuro: el de su tono
 * sobre fondo oscuro, sin «Color de fondo». Lo usan los bloques de la barra
 * y el brillo de arriba del panel.
 */
export const notificationPanelColor = (notification: NotificationElement) =>
  notificationToneColor({
    ...notification,
    theme: "dark",
    hasColorBackground: false,
  });
