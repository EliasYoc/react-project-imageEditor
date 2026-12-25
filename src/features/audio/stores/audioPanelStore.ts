import { useStore } from "zustand";
import { createStore } from "zustand/vanilla";

interface AudioPanelState {
  isOpen: boolean;
  setIsOpen: (isOpen: boolean) => void;
}

/**
 * Si el panel Audio está abierto. Lo abren «Añadir audio» (al elegir el
 * archivo) y la píldora del audio, que no están dentro del panel.
 */
export const audioPanelStore = createStore<AudioPanelState>()((set) => ({
  isOpen: false,
  setIsOpen: (isOpen) => set({ isOpen }),
}));

export const useAudioPanelStore = <T>(
  selector: (state: AudioPanelState) => T
) => useStore(audioPanelStore, selector);
