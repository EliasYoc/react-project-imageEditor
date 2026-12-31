import { GRID_SIZE_ITEMS, type GridSize } from "../constants/gridSizes";

/** Guarda el último tamaño elegido para la cuadrícula. */
export const GRID_SIZE_STORAGE_KEY = "editor:tamano-cuadricula";

const DEFAULT_GRID_SIZE: GridSize = "medium";

export const saveGridSize = (size: GridSize) => {
  try {
    localStorage.setItem(GRID_SIZE_STORAGE_KEY, size);
  } catch {
    // Con el almacenamiento bloqueado, el tamaño dura hasta recargar.
  }
};

/** El tamaño elegido, o el de entrada si no se ha elegido o ya no existe. */
export const readSavedGridSize = (): GridSize => {
  let saved: string | null = null;
  try {
    saved = localStorage.getItem(GRID_SIZE_STORAGE_KEY);
  } catch {
    // Con el almacenamiento bloqueado no hay ninguno guardado.
  }
  return (
    GRID_SIZE_ITEMS.find(({ value }) => value === saved)?.value ??
    DEFAULT_GRID_SIZE
  );
};
