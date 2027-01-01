import { useStore } from "zustand";
import { createStore } from "zustand/vanilla";

/**
 * Si el slider del volumen está abierto. Fuera del componente, porque tocar el
 * lienzo lo cierra (ver `handlePlayerTap`).
 */
const volumeStore = createStore<{ isOpen: boolean }>()(() => ({
  isOpen: false,
}));

export const useIsVolumeOpen = () =>
  useStore(volumeStore, (state) => state.isOpen);

export const isVolumeOpen = () => volumeStore.getState().isOpen;

export const setVolumeOpen = (isOpen: boolean) =>
  volumeStore.setState({ isOpen });
