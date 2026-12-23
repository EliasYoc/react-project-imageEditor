import { activeSlotAt, slotEnd } from "../../../lib/canvasToast/toastSequence";
import type { NotificationElement } from "../../model/types";
import { notificationSlot } from "./notificationSequence";

// Aparte de `notificationSequence`: este archivo no lo importa el store, así
// que no entra en el chunk del inicio.

/** Lo que se ve de las notificaciones: cuál y en qué segundo de su animación. */
export interface NotificationView {
  id: string;
  seconds: number;
}

/**
 * La que se ve en el segundo `seconds` del video o del audio, y en qué
 * segundo de su animación va. null: ninguna. `sorted`, en el orden en que
 * salen (nunca se cruzan).
 */
export const notificationAt = (
  sorted: readonly NotificationElement[],
  seconds: number
): NotificationView | null => {
  const index = activeSlotAt(sorted.map(notificationSlot), seconds);
  if (index === -1) return null;
  const { id, startSeconds } = sorted[index];
  return { id, seconds: seconds - startSeconds };
};

/** Cuándo termina la última (0 sin ninguna). `sorted`, en el orden en que salen. */
export const lastNotificationEnd = (sorted: readonly NotificationElement[]) => {
  const last = sorted.at(-1);
  return last ? slotEnd(notificationSlot(last)) : 0;
};
