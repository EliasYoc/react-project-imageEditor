import { lastNotificationEnd } from "../../../editor/elements/notification/notificationTimeline";
import type {
  AudioClip,
  NotificationElement,
} from "../../../editor/model/types";

/** Lo que se ve entero, como poco, un texto que entra al final del video. */
const SECONDS_AFTER_ENTRANCE = 1;

/** Lo que lleva un lienzo o una foto que decide cuánto dura su video. */
interface VideoContent {
  audio: AudioClip | null;
  /** En el orden en que salen. */
  notifications: readonly NotificationElement[];
  /** Cuándo termina de entrar el último texto con animación; 0 sin ninguno. */
  entranceEnd: number;
}

/**
 * Lo que dura el video de un lienzo o una foto, si lo decide lo que lleva: el
 * trozo del audio o, sin audio, el final de la última notificación, si para
 * entonces ya entraron los textos. null si no hay ni audio ni notificaciones:
 * entonces se elige al exportar (`ANIMATION_VIDEO_SECONDS`).
 */
export const contentVideoSeconds = ({
  audio,
  notifications,
  entranceEnd,
}: VideoContent): number | null => {
  if (audio) return audio.length;
  if (notifications.length === 0) return null;
  const notificationsEnd = lastNotificationEnd(notifications);
  return entranceEnd > 0
    ? Math.max(notificationsEnd, entranceEnd + SECONDS_AFTER_ENTRANCE)
    : notificationsEnd;
};
