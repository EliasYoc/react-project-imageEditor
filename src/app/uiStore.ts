import { useStore } from "zustand";
import { createStore } from "zustand/vanilla";

/** Qué diálogo global está abierto. */
export type GlobalDialog = "export" | "shortcuts" | "releaseNotes" | null;

/** El tamaño de los cuadros de la cuadrícula. */
export type GridSize = "large" | "medium" | "small";

interface UiState {
  dialog: GlobalDialog;
  openDialog: (dialog: Exclude<GlobalDialog, null>) => void;
  closeDialog: () => void;
  /** La cabecera y la barra inferior están ocultas (más sitio para el lienzo). */
  areBarsHidden: boolean;
  toggleBars: () => void;
  /** Se ve la cuadrícula encima del lienzo, para colocar los elementos. */
  isGridVisible: boolean;
  toggleGrid: () => void;
  gridSize: GridSize;
  setGridSize: (gridSize: GridSize) => void;
}

/**
 * Estado de la interfaz que no es parte del documento: los diálogos que se
 * abren desde varios sitios (un botón y un atajo de teclado), si las barras
 * están ocultas y la cuadrícula. Va aparte del store del editor para no mezclarlo con el
 * documento ni con su historial.
 */
export const uiStore = createStore<UiState>()((set) => ({
  dialog: null,
  openDialog: (dialog) => set({ dialog }),
  closeDialog: () => set({ dialog: null }),
  areBarsHidden: false,
  toggleBars: () =>
    set(({ areBarsHidden }) => ({ areBarsHidden: !areBarsHidden })),
  isGridVisible: false,
  toggleGrid: () =>
    set(({ isGridVisible }) => ({ isGridVisible: !isGridVisible })),
  gridSize: "medium",
  setGridSize: (gridSize) => set({ gridSize }),
}));

export const useUiStore = <T>(selector: (state: UiState) => T) =>
  useStore(uiStore, selector);
