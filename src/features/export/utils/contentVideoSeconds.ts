import { lastNotificationEnd } from "../../../editor/elements/notification/notificationTimeline";
import type {
  AudioClip,
  NotificationElement,
} from "../../../editor/model/types";

/**
 * Lo que dura el video de un lienzo o una foto, si lo decide lo que lleva: el
 * trozo del audio o, sin audio, el final de la última notificación
 * (`notifications`, en el orden en que salen). null si no hay ni uno ni otras:
 * entonces se elige al exportar (`ANIMATION_VIDEO_SECONDS`).
 */
export const contentVideoSeconds = (
  audio: AudioClip | null,
  notifications: readonly NotificationElement[]
): number | null => {
  if (audio) return audio.length;
  return notifications.length ? lastNotificationEnd(notifications) : null;
};
