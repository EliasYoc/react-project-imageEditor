/*
 * Varias notificaciones, una detrás de otra: nunca a la vez y nunca
 * cruzadas. Cada una ocupa un hueco de tiempo (`ToastSlot`); la lista va
 * ordenada por su inicio.
 */

/** El tiempo que ocupa una notificación, en segundos. */
export interface ToastSlot {
  start: number;
  /** Lo que dura entera (`ToastTiming.total`). */
  duration: number;
}

/** Margen al comparar tiempos: los decimales no deben dar un cruce falso. */
const EPSILON = 1e-6;

export const slotEnd = ({ start, duration }: ToastSlot) => start + duration;

/** Lo que duran juntas las notificaciones desde la `index` hasta la última. */
const durationFrom = (slots: readonly ToastSlot[], index: number) =>
  slots.slice(index).reduce((sum, slot) => sum + slot.duration, 0);

/**
 * Entre qué segundos puede empezar la `index`: después de que termine la
 * anterior y, con `limit` (lo que dura el audio o el video), dejando sitio
 * para ella y las de después, que se empujan. Sin límite, hasta `maxWait`
 * segundos después de la anterior.
 */
export const startRange = (
  slots: readonly ToastSlot[],
  index: number,
  limit: number | null,
  maxWait: number
) => {
  const min = index === 0 ? 0 : slotEnd(slots[index - 1]);
  const max =
    limit === null ? min + maxWait : limit - durationFrom(slots, index);
  return { min, max: Math.max(min, max) };
};

/**
 * Cuántos segundos más puede durar la `index` sin pasarse de `limit`, si se
 * empujan las de después (Infinity sin límite).
 */
export const roomToGrow = (
  slots: readonly ToastSlot[],
  index: number,
  limit: number | null
) =>
  limit === null
    ? Infinity
    : Math.max(0, limit - slots[index].start - durationFrom(slots, index));

/**
 * Los inicios después de que la `from` cambie: cada una de las siguientes
 * empieza, como pronto, cuando termina la anterior. Las que ya iban después
 * no se mueven.
 */
export const pushLaterOnes = (slots: readonly ToastSlot[], from: number) => {
  const starts = slots.map((slot) => slot.start);
  for (let index = from + 1; index < slots.length; index++) {
    const previousEnd = starts[index - 1] + slots[index - 1].duration;
    if (starts[index] < previousEnd - EPSILON) starts[index] = previousEnd;
  }
  return starts;
};

/** La que se ve en el segundo `seconds`, o -1 si ninguna. */
export const activeSlotAt = (slots: readonly ToastSlot[], seconds: number) =>
  slots.findIndex(
    (slot) => seconds >= slot.start - EPSILON && seconds < slotEnd(slot)
  );

/** Las que no caben enteras antes de `limit` (ninguna sin límite). */
export const overflowingSlots = (
  slots: readonly ToastSlot[],
  limit: number | null
) =>
  limit === null
    ? []
    : slots.flatMap((slot, index) =>
        slotEnd(slot) > limit + EPSILON ? [index] : []
      );

/**
 * Dónde empieza una nueva de `duration` segundos puesta detrás de la última:
 * `gap` segundos después o, si con `limit` no hay sitio para el hueco, justo
 * al terminar. Null si ni así cabe.
 */
export const startAfterLast = (
  slots: readonly ToastSlot[],
  duration: number,
  limit: number | null,
  gap: number
) => {
  const lastEnd = slots.length ? slotEnd(slots[slots.length - 1]) : 0;
  const room = limit === null ? Infinity : limit - lastEnd - duration;
  if (room < -EPSILON) return null;
  const wait = slots.length ? Math.min(gap, Math.max(0, room)) : 0;
  return lastEnd + wait;
};
