import {
  hasVisibleTone,
  notificationToneColor,
} from "../../../editor/elements/notification/notificationPaint";
import type { NotificationElement } from "../../../editor/model/types";

/**
 * El color de una notificación en su panel, que es oscuro: el de su tono
 * sobre fondo oscuro, sin «Color de fondo». Lo usan los bloques de la barra
 * y el brillo de arriba del panel. Si su tono no se ve en el lienzo, el gris
 * del tipo: el elegido se guarda, por si vuelve a tener color.
 */
export const notificationPanelColor = (notification: NotificationElement) =>
  notificationToneColor({
    ...notification,
    tone: hasVisibleTone(notification) ? notification.tone : 0,
    theme: "dark",
    hasColorBackground: false,
  });
