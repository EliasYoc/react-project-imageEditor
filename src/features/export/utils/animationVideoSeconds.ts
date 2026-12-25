import { lastNotificationEnd } from "../../../editor/elements/notification/notificationTimeline";
import type {
  AudioClip,
  NotificationElement,
} from "../../../editor/model/types";
import { ANIMATION_VIDEO_SECONDS } from "../constants/animationVideo";

/**
 * Lo que dura el video de un lienzo o una foto: lo que el trozo del audio;
 * sin audio, hasta que termina la última notificación (`notifications`, en
 * el orden en que salen) o, si no hay, `ANIMATION_VIDEO_SECONDS`.
 */
export const animationVideoSeconds = (
  audio: AudioClip | null,
  notifications: readonly NotificationElement[]
) => {
  if (audio) return audio.length;
  return notifications.length
    ? lastNotificationEnd(notifications)
    : ANIMATION_VIDEO_SECONDS;
};
