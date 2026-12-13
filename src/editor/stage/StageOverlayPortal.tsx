import type { ReactNode } from "react";
import { createPortal } from "react-dom";
import { useStore } from "zustand";
import { createStore } from "zustand/vanilla";
import styles from "./StageOverlayPortal.module.css";

/** El elemento de `StageOverlaySlot`, mientras está montado. */
const slotStore = createStore<{ slot: HTMLElement | null }>()(() => ({
  slot: null,
}));

/**
 * Dónde se pintan las capas de `StageOverlayPortal`: cubre el área del
 * lienzo, encima de él y debajo de las barras y los paneles. Lo que sale de
 * ella se recorta. La pone `EditorStage`.
 */
export const StageOverlaySlot = () => (
  <div
    ref={(slot) => {
      slotStore.setState({ slot });
      return () => slotStore.setState({ slot: null });
    }}
    className={styles.slot}
  />
);

/**
 * Pinta `children` encima del lienzo desde cualquier parte de la app, con
 * las coordenadas del área del lienzo (las de la vista).
 *
 * Es un portal de React: sus eventos siguen el árbol de quien lo pinta. Así,
 * tocar una capa que pinta un panel no lo cierra, y como no está dentro del
 * lienzo, tampoco dibuja. Solo recibe el puntero lo que tenga
 * `pointer-events: auto`.
 */
export const StageOverlayPortal = ({ children }: { children: ReactNode }) => {
  const slot = useStore(slotStore, (state) => state.slot);
  return slot && createPortal(children, slot);
};
