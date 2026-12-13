import { useSyncExternalStore } from "react";
import { adjustingStore } from "../../components/ui/adjusting";
import { openOverlaysStore } from "../../components/ui/openOverlays";
import { editorStore } from "../store/editorStore";

/** Qué está haciendo quien usa el editor ahora mismo. */
export interface Activity {
  /** Arrastra un control cuyo efecto se ve en el lienzo (opacidad, grano). */
  isAdjusting: boolean;
  /** Escribe un texto (el editor de texto está abierto). */
  isWriting: boolean;
  /** Está en el modo Dibujar. */
  isDrawing: boolean;
  /** Hay un diálogo, un panel, un menú o un globo abierto. */
  isOverlayOpen: boolean;
}

/**
 * La actividad de ahora, sin suscribirse: para manejadores de eventos y
 * funciones fuera de React.
 */
export const getActivity = (): Activity => {
  const { mode, editingTextId } = editorStore.getState();
  return {
    isAdjusting: adjustingStore.getState().isAdjusting,
    isWriting: editingTextId !== null,
    isDrawing: mode === "draw",
    isOverlayOpen: openOverlaysStore.getState().count > 0,
  };
};

const STORES = [editorStore, adjustingStore, openOverlaysStore];

const subscribeToActivity = (onChange: () => void) => {
  const unsubscribers = STORES.map((store) => store.subscribe(onChange));
  return () => unsubscribers.forEach((unsubscribe) => unsubscribe());
};

/**
 * Un dato de la actividad, p. ej. `useActivity("isWriting")`. Se pide uno
 * solo a propósito: el componente se vuelve a pintar cuando cambia ese dato,
 * no con cualquier cambio de los stores de los que sale.
 */
export const useActivity = (key: keyof Activity): boolean =>
  useSyncExternalStore(subscribeToActivity, () => getActivity()[key]);
