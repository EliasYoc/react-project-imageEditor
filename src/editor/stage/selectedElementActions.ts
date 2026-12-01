import { editorStore } from "../store/editorStore";
import { viewStore } from "./viewStore";

/**
 * Cuánto se mueve la copia respecto al original (hacia abajo y a la derecha),
 * en píxeles de la pantalla: se ve igual con cualquier zoom.
 */
const DUPLICATE_OFFSET_PX = 24;

/** Duplica el elemento seleccionado, un poco movido; la copia queda seleccionada. */
export const duplicateSelectedElement = () => {
  const { selectedElementId, duplicateElement } = editorStore.getState();
  if (!selectedElementId) return;
  const offset = DUPLICATE_OFFSET_PX / viewStore.getState().view.scale;
  duplicateElement(selectedElementId, { x: offset, y: offset });
};

/** Quita el elemento seleccionado (se puede deshacer). */
export const removeSelectedElement = () => {
  const { selectedElementId, removeElement } = editorStore.getState();
  if (selectedElementId) removeElement(selectedElementId);
};
