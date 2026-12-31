import { create } from "zustand";

interface EditorEntrance {
  isPlaying: boolean;
  /** Las veces que se ha pedido verla: al volver a pedirla, empieza otra vez. */
  playCount: number;
}

/**
 * La entrada, con su animación, del texto que se está escribiendo. Va aparte de
 * la del lienzo (`playbackClock`), que está en pausa mientras se escribe.
 */
const useEditorEntranceStore = create<EditorEntrance>(() => ({
  isPlaying: false,
  playCount: 0,
}));

export const useEditorEntrance = () => useEditorEntranceStore();

export const playEditorEntrance = () =>
  useEditorEntranceStore.setState(({ playCount }) => ({
    isPlaying: true,
    playCount: playCount + 1,
  }));

/** El texto se ve entero: ya entró, o se sigue escribiendo. */
export const stopEditorEntrance = () => {
  if (!useEditorEntranceStore.getState().isPlaying) return;
  useEditorEntranceStore.setState({ isPlaying: false });
};
