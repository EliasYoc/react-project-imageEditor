import { useStore } from "zustand";
import { createStore } from "zustand/vanilla";

/**
 * Si se está arrastrando un control cuyo efecto se ve en el lienzo (p. ej. la
 * opacidad o el grano del fondo). Mientras dura, los paneles se apartan de la
 * vista para que se vea el lienzo entero.
 *
 * Va en `components/ui` porque lo lee `Panel`, que no sabe nada del editor.
 * El resto de la app lo lee con `useActivity("isAdjusting")`.
 */
export const adjustingStore = createStore<{ isAdjusting: boolean }>()(() => ({
  isAdjusting: false,
}));

export const setAdjusting = (isAdjusting: boolean) =>
  adjustingStore.setState({ isAdjusting });

export const useIsAdjusting = () =>
  useStore(adjustingStore, (state) => state.isAdjusting);
