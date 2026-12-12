import { PHOTO_FILTER_IDS } from "../../../editor/engine/filters/definitions";
import type { PhotoFilterId } from "../../../editor/model/types";

export type FilterShortcut =
  | { type: "choose"; id: PhotoFilterId }
  | { type: "step"; direction: 1 | -1 }
  | { type: "compare" }
  | { type: "pause" };

type KeyInfo = Pick<KeyboardEvent, "key" | "ctrlKey" | "metaKey" | "altKey">;

/**
 * Las teclas que eligen filtro, en el orden de la rejilla: del 1 al 9 y,
 * para el décimo, el 0, como en la fila de números del teclado.
 */
export const FILTER_KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0"];

/**
 * Qué hace una tecla con la pestaña Filtros a la vista (null = nada), como
 * en el ejemplo:
 * - 1 a 9 y 0: elige ese filtro · ← →: el anterior o el siguiente
 * - C: comparar · P: pausar o reanudar
 *
 * Con Ctrl, ⌘ o Alt no hace nada: esas combinaciones son de otros atajos o
 * del navegador. Es una función pura, para probarla sin DOM.
 */
export const getFilterShortcut = ({
  key,
  ctrlKey,
  metaKey,
  altKey,
}: KeyInfo): FilterShortcut | null => {
  if (ctrlKey || metaKey || altKey) return null;
  const index = FILTER_KEYS.indexOf(key);
  if (index >= 0 && index < PHOTO_FILTER_IDS.length) {
    return { type: "choose", id: PHOTO_FILTER_IDS[index] };
  }
  if (key === "ArrowLeft") return { type: "step", direction: -1 };
  if (key === "ArrowRight") return { type: "step", direction: 1 };
  const lowerKey = key.toLowerCase();
  if (lowerKey === "c") return { type: "compare" };
  if (lowerKey === "p") return { type: "pause" };
  return null;
};

/** El filtro de al lado; después del último va el primero, y al revés. */
export const neighborFilter = (id: PhotoFilterId, direction: 1 | -1) => {
  const count = PHOTO_FILTER_IDS.length;
  const index = PHOTO_FILTER_IDS.indexOf(id);
  return PHOTO_FILTER_IDS[(index + direction + count) % count];
};
