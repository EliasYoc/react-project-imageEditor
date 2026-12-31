import { useStore } from "zustand";
import { createStore } from "zustand/vanilla";
import type { GridSize } from "../constants/gridSizes";
import { readSavedGridSize, saveGridSize } from "../utils/savedGridSize";

interface GridState {
  size: GridSize;
  /** Cambia el tamaño de los cuadros y lo recuerda para la próxima visita. */
  setSize: (size: GridSize) => void;
}

/**
 * El tamaño de la cuadrícula. Si se ve o no está en `uiStore`, porque también
 * lo cambia un atajo de teclado, y no se recuerda: así nadie la encuentra
 * puesta al volver y la toma por parte del dibujo.
 */
export const gridStore = createStore<GridState>()((set) => ({
  size: readSavedGridSize(),
  setSize: (size) => {
    set({ size });
    saveGridSize(size);
  },
}));

export const useGridStore = <T>(selector: (state: GridState) => T) =>
  useStore(gridStore, selector);
