import { getActivity } from "../hooks/useActivity";
import { editorStore } from "../store/editorStore";
import { selectSelectedElement } from "../store/selectors";
import { cascadeOffset } from "./viewStore";

// Duplicar y eliminar no actúan mientras se escribe un texto: el foco puede
// estar en un control suyo (el slider de tamaño, la barra), y Supr borraría
// el texto a medio escribir y Ctrl + D lo copiaría sin lo escrito.

/** Duplica el elemento seleccionado, un poco movido; la copia queda seleccionada. */
export const duplicateSelectedElement = () => {
  const { selectedElementId, duplicateElement } = editorStore.getState();
  if (!selectedElementId || getActivity().isWriting) return;
  duplicateElement(selectedElementId, cascadeOffset());
};

/** Voltea en horizontal (en espejo) el elemento seleccionado, o lo devuelve. */
export const flipSelectedElement = () => {
  const state = editorStore.getState();
  const selected = selectSelectedElement(state);
  if (selected) {
    state.editElement(selected.id, { isFlipped: !selected.isFlipped });
  }
};

/** Quita el elemento seleccionado (se puede deshacer). */
export const removeSelectedElement = () => {
  const { selectedElementId, removeElement } = editorStore.getState();
  if (selectedElementId && !getActivity().isWriting) {
    removeElement(selectedElementId);
  }
};
