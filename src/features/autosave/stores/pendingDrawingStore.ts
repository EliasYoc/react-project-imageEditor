import { useStore } from "zustand";
import { createStore } from "zustand/vanilla";
import { useEditorStore } from "../../../editor/store/editorStore";
import { rememberedTabDrawing } from "../utils/rememberedDrawing";

interface PendingDrawingState {
  /**
   * Hay un dibujo guardado de antes de cargar la página. Tras recargarla se
   * sabe al momento; en una pestaña nueva, al terminar de buscarlo.
   */
  isFound: boolean;
  /** La miniatura del dibujo que ofrece el inicio, sea guardado o abierto. */
  thumbnail: string | null;
}

export const pendingDrawingStore = createStore<PendingDrawingState>()(() => ({
  isFound: rememberedTabDrawing() !== null,
  thumbnail: null,
}));

export const useDrawingThumbnail = () =>
  useStore(pendingDrawingStore, (state) => state.thumbnail);

/**
 * Hay un dibujo guardado que se puede seguir editando. Al abrirlo, o al
 * empezar otra cosa, deja de estar pendiente: ya hay un documento abierto.
 */
export const useHasPendingDrawing = () => {
  const isFound = useStore(pendingDrawingStore, (state) => state.isFound);
  const isAnythingOpen = useEditorStore((state) => state.documentId !== null);
  return isFound && !isAnythingOpen;
};
