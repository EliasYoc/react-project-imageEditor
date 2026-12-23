import { useStore } from "zustand";
import { createStore } from "zustand/vanilla";
import { activeSlotAt, slotEnd } from "../../lib/canvasToast/toastSequence";
import { toastTiming } from "../../lib/canvasToast/toastTiming";
import { notificationSlot } from "../elements/notification/notificationSequence";
import { editorStore, type EditorStore } from "../store/editorStore";
import {
  selectNotifications,
  selectShownNotificationId,
  selectVideo,
} from "../store/selectors";
import { currentAnimationTime, onAnimationTick } from "./animationClock";
import { audioPlaybackSeconds } from "./audioPlaybackClock";

/*
 * Qué notificación se ve en el lienzo, y en qué segundo de su animación. Solo
 * se ve una (nunca se cruzan):
 * 1. con su panel abierto, la que se edita, una y otra vez;
 * 2. en un video, la de su segundo; con el audio sonando, la de lo que
 *    suena; con el ▶ de la barra, la de ese momento;
 * 3. si no, la elegida (`selectShownNotificationId`), quieta y abierta.
 */

/** Lo que se ve de las notificaciones: cuál y en qué segundo de su animación. */
export interface NotificationView {
  id: string;
  seconds: number;
}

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

/** Cuándo empezó el ▶ de la barra, en el reloj de la página (null: parado). */
const previewStore = createStore<{ startedAt: number | null }>()(() => ({
  startedAt: null,
}));
let stopPreviewTicks: (() => void) | null = null;

/** Para el ▶ de la barra. */
export const stopNotificationPreview = () => {
  stopPreviewTicks?.();
  stopPreviewTicks = null;
  previewStore.setState({ startedAt: null });
};

/**
 * El ▶ de la barra, en una foto o un lienzo sin audio: muestra las
 * notificaciones como saldrán en el video, desde el principio, y se para
 * cuando termina la última.
 */
export const playNotificationPreview = () => {
  stopNotificationPreview();
  const startedAt = currentAnimationTime(null);
  previewStore.setState({ startedAt });
  stopPreviewTicks = onAnimationTick(null, (now) => {
    const slots = selectNotifications(editorStore.getState()).map(
      notificationSlot
    );
    const end = slots.length ? slotEnd(slots[slots.length - 1]) : 0;
    if (now - startedAt >= end) stopNotificationPreview();
  });
};

export const useIsNotificationPreviewPlaying = () =>
  useStore(previewStore, (state) => state.startedAt !== null);

/**
 * El segundo del documento que suena o se reproduce: el del video, el del
 * audio o el del ▶ de la barra. null si no se reproduce nada.
 */
const playingSeconds = (state: EditorStore) => {
  const video = selectVideo(state);
  if (video) return video.element.currentTime;
  const audio = state.audio ? audioPlaybackSeconds() : null;
  if (audio !== null) return audio;
  const { startedAt } = previewStore.getState();
  return startedAt === null ? null : currentAnimationTime(null) - startedAt;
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

  const seconds = playingSeconds(state);
  if (seconds !== null) {
    const index = activeSlotAt(notifications.map(notificationSlot), seconds);
    if (index === -1) return null;
    const { id, startSeconds } = notifications[index];
    return { id, seconds: seconds - startSeconds };
  }

  const shownId = selectShownNotificationId(state);
  const shown = notifications.find(
    (notification) => notification.id === shownId
  );
  return shown ? { id: shown.id, seconds: toastTiming(shown).restAt } : null;
};
