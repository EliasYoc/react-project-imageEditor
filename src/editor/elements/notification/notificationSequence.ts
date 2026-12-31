import {
  pushLaterOnes,
  slotEnd,
  startAfterLast,
  startRange,
  type ToastSlot,
} from "../../../lib/canvasToast/toastSequence";
import {
  LOADING_SECONDS,
  STAY_SECONDS,
  toastTiming,
} from "../../../lib/canvasToast/toastTiming";
import type {
  AudioClip,
  NotificationElement,
  Photo,
  VideoClip,
} from "../../model/types";

/** Cuántas notificaciones puede tener un documento. */
export const MAX_NOTIFICATIONS = 10;
/** En una foto o un lienzo sin audio, cuánto puede esperar una tras la anterior. */
export const MAX_WAIT_SECONDS = 10;
/** El hueco con que se pone una nueva detrás de la última, si cabe. */
export const GAP_SECONDS = 1;

/** Los campos que cambian lo que dura (`toastTiming`). */
export type NotificationTimingFields = Pick<
  NotificationElement,
  "description" | "isLoading" | "loadingSeconds" | "staySeconds"
>;

/** Las notificaciones en el orden en que salen. */
export const sortByStart = (notifications: readonly NotificationElement[]) =>
  [...notifications].sort((a, b) => a.startSeconds - b.startSeconds);

export const notificationSlot = (
  notification: NotificationTimingFields &
    Pick<NotificationElement, "startSeconds">
): ToastSlot => ({
  start: notification.startSeconds,
  duration: toastTiming(notification).total,
});

/**
 * Hasta qué segundo pueden durar: lo que dura el trozo del video o el del audio.
 * null en una foto o un lienzo sin audio: el video que se exporta dura lo
 * que ellas.
 */
export const notificationTimeLimit = ({
  photo: { video },
  videoClip,
  audio,
}: {
  photo: Pick<Photo, "video">;
  videoClip: Pick<VideoClip, "length"> | null;
  audio: Pick<AudioClip, "length"> | null;
}) => (video ? (videoClip?.length ?? video.duration) : (audio?.length ?? null));

/**
 * Dónde empieza una nueva como `draft` detrás de la última de `sorted`
 * (`GAP_SECONDS` después, si cabe) y cuánto se queda: lo suyo o, si así no
 * cabe en `limit`, lo mínimo. null si ya hay `MAX_NOTIFICATIONS` o ni así
 * cabe.
 */
export const placeAfterLast = (
  sorted: readonly NotificationElement[],
  draft: NotificationTimingFields,
  limit: number | null
) => {
  if (sorted.length >= MAX_NOTIFICATIONS) return null;
  const slots = sorted.map(notificationSlot);
  for (const staySeconds of [draft.staySeconds, STAY_SECONDS.min]) {
    const duration = notificationSlot({
      ...draft,
      staySeconds,
      startSeconds: 0,
    }).duration;
    const startSeconds = startAfterLast(slots, duration, limit, GAP_SECONDS);
    if (startSeconds !== null) return { startSeconds, staySeconds };
  }
  return null;
};

const clamp = (value: number, { min, max }: { min: number; max: number }) =>
  Math.min(max, Math.max(min, value));

/**
 * Las notificaciones (`sorted`, en orden) después de cambiar la `id` con
 * `patch`, sin que se crucen:
 * - su inicio no pasa del fin de la anterior ni deja a las de después fuera
 *   de `limit`;
 * - si dura más y con `limit` no caben todas, se acorta lo que se queda;
 * - las de después que se cruzarían se empujan; las demás no se mueven.
 *
 * Las que no cambian son los mismos objetos.
 */
export const editNotificationInSequence = (
  sorted: readonly NotificationElement[],
  id: string,
  patch: Partial<NotificationElement>,
  limit: number | null
) => {
  const index = sorted.findIndex((notification) => notification.id === id);
  if (index === -1) return [...sorted];
  const slotsWith = (edited: NotificationElement) =>
    sorted.map((notification, at) =>
      notificationSlot(at === index ? edited : notification)
    );

  let edited: NotificationElement = {
    ...sorted[index],
    ...patch,
    staySeconds: clamp(
      patch.staySeconds ?? sorted[index].staySeconds,
      STAY_SECONDS
    ),
    loadingSeconds: clamp(
      patch.loadingSeconds ?? sorted[index].loadingSeconds,
      LOADING_SECONDS
    ),
  };
  if (patch.startSeconds !== undefined) {
    const range = startRange(slotsWith(edited), index, limit, MAX_WAIT_SECONDS);
    edited = { ...edited, startSeconds: clamp(patch.startSeconds, range) };
  }

  const growth =
    notificationSlot(edited).duration -
    notificationSlot(sorted[index]).duration;
  if (limit !== null && growth > 0) {
    const pushed = slotsWith(edited);
    const starts = pushLaterOnes(pushed, index);
    const last = pushed.length - 1;
    const overflow = slotEnd({ ...pushed[last], start: starts[last] }) - limit;
    const shorten = Math.min(
      overflow,
      growth,
      edited.staySeconds - STAY_SECONDS.min
    );
    if (shorten > 0) {
      edited = { ...edited, staySeconds: edited.staySeconds - shorten };
    }
  }

  const starts = pushLaterOnes(slotsWith(edited), index);
  return sorted.map((notification, at) => {
    if (at === index) return edited;
    return starts[at] === notification.startSeconds
      ? notification
      : { ...notification, startSeconds: starts[at] };
  });
};

/**
 * Las notificaciones (`sorted`, en orden) con la `id` cambiada de puesto con
 * la de al lado (`offset` -1, la anterior; 1, la siguiente). Se cambian sus
 * momentos y el hueco entre las dos se conserva: la que queda primera empieza
 * donde empezaba la primera, y la otra termina donde terminaba la segunda.
 * Así ocupan el mismo tramo: no empujan a las demás ni se salen del audio o
 * del video. null si no hay ninguna a ese lado.
 */
export const swapWithNeighbor = (
  sorted: readonly NotificationElement[],
  id: string,
  offset: -1 | 1
) => {
  const index = sorted.findIndex((notification) => notification.id === id);
  const neighbor = index + offset;
  if (index === -1 || neighbor < 0 || neighbor >= sorted.length) return null;
  const firstAt = Math.min(index, neighbor);
  const [first, second] = [sorted[firstAt], sorted[firstAt + 1]];
  const gap = second.startSeconds - slotEnd(notificationSlot(first));
  const nowFirst = { ...second, startSeconds: first.startSeconds };
  const nowSecond = {
    ...first,
    startSeconds: slotEnd(notificationSlot(nowFirst)) + gap,
  };
  return sorted.map((notification, at) =>
    at === firstAt ? nowFirst : at === firstAt + 1 ? nowSecond : notification
  );
};
