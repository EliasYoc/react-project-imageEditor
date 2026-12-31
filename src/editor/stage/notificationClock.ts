import { toastTiming } from "../../lib/canvasToast/toastTiming";
import {
  notificationAt,
  type NotificationView,
} from "../elements/notification/notificationTimeline";
import type { EditorStore } from "../store/editorStore";
import {
  selectNotifications,
  selectShownNotificationId,
  selectVideo,
} from "../store/selectors";
import { currentAnimationTime } from "./animationClock";
import { playingSeconds } from "./playbackClock";

/*
 * Qué notificación se ve en el lienzo, y en qué segundo de su animación. Solo
 * se ve una (nunca se cruzan):
 * 1. con su panel abierto, la que se edita, una y otra vez;
 * 2. en un video, la de su segundo; con el audio sonando, la de lo que
 *    suena; con el ▶ de la barra, la de ese momento;
 * 3. si no, la elegida (`selectShownNotificationId`), quieta y abierta.
 */

/** Mientras se edita, lo que espera escondida antes de volver a empezar. */
const LOOP_PAUSE_SECONDS = 0.8;

/** Desde cuándo se repite la que se edita (en el reloj de la página). */
let loop = { id: null as string | null, startedAt: 0 };

/** La que se edita vuelve a empezar (p. ej. tras cambiarle algo en el panel). */
export const restartNotificationLoop = () => {
  loop = { ...loop, startedAt: currentAnimationTime(null) };
};

const loopSeconds = (id: string, period: number) => {
  if (loop.id !== id) loop = { id, startedAt: currentAnimationTime(null) };
  return (currentAnimationTime(null) - loop.startedAt) % period;
};

/** Lo que se ve ahora (null: ninguna). */
export const notificationViewNow = (
  state: EditorStore
): NotificationView | null => {
  const notifications = selectNotifications(state);
  const editing = notifications.find(
    (notification) => notification.id === state.editingNotificationId
  );
  if (editing) {
    const period = toastTiming(editing).total + LOOP_PAUSE_SECONDS;
    return { id: editing.id, seconds: loopSeconds(editing.id, period) };
  }

  // En un video en pausa también se ve la de su segundo.
  const video = selectVideo(state);
  const seconds = video ? currentAnimationTime(video) : playingSeconds(state);
  if (seconds !== null) return notificationAt(notifications, seconds);

  const shownId = selectShownNotificationId(state);
  const shown = notifications.find(
    (notification) => notification.id === shownId
  );
  return shown ? { id: shown.id, seconds: toastTiming(shown).restAt } : null;
};
