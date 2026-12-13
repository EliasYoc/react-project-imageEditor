import { useStore } from "zustand";
import { createStore } from "zustand/vanilla";

interface UpdateState {
  /**
   * Hay una versión nueva de la app lista, pero no se aplicó sola porque se
   * habría perdido algo (p. ej. un dibujo abierto): la cabecera muestra el
   * botón "Actualizar".
   */
  isReady: boolean;
  /**
   * El service worker está registrado: se puede buscar una versión nueva al
   * pedirlo. Sin él (en desarrollo o en un navegador sin soporte) no hay
   * nada que buscar.
   */
  canCheck: boolean;
  /** Se está buscando una versión nueva porque se pidió desde el menú ⋮. */
  isChecking: boolean;
}

/** Estado de las actualizaciones de la app (fuera de React: lo cambia el service worker). */
export const updateStore = createStore<UpdateState>()(() => ({
  isReady: false,
  canCheck: false,
  isChecking: false,
}));

export const useUpdateStore = <T>(selector: (state: UpdateState) => T) =>
  useStore(updateStore, selector);
