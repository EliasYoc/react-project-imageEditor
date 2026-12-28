import { useStore } from "zustand";
import { createStore } from "zustand/vanilla";

interface FontRowState {
  /** La fila de fuentes, encima de la barra del texto, está abierta. */
  isOpen: boolean;
  toggle: () => void;
}

/**
 * Lo comparten el botón «Fuente», dentro de la barra, y la fila, fuera de
 * ella. Solo lo cambia el botón: al elegir otro texto, la fila sigue como
 * estaba.
 */
export const fontRowStore = createStore<FontRowState>()((set) => ({
  isOpen: false,
  toggle: () => set(({ isOpen }) => ({ isOpen: !isOpen })),
}));

export const useFontRowStore = <T>(selector: (state: FontRowState) => T) =>
  useStore(fontRowStore, selector);
