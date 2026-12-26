import { useStore } from "zustand";
import { createStore } from "zustand/vanilla";

interface SaveStatusState {
  /**
   * El último intento de guardar falló por falta de espacio. Vuelve a false
   * en cuanto algo se guarda.
   */
  isOutOfSpace: boolean;
}

export const saveStatusStore = createStore<SaveStatusState>()(() => ({
  isOutOfSpace: false,
}));

export const useIsOutOfSpace = () =>
  useStore(saveStatusStore, (state) => state.isOutOfSpace);
