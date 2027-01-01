import { useStore } from "zustand";
import { createStore } from "zustand/vanilla";
import { editorStore, useEditorStore } from "../../../editor/store/editorStore";
import { selectAudio } from "../../../editor/store/selectors";

/** Las dos barras de Reproductor. Solo la activa es alta y tiene asas. */
export type StripName = "video" | "audio";

/**
 * El audio con el que se eligió la barra del video. Con otro, o si no se ha
 * elegido, la activa es la del audio: al añadir uno se ven ya sus asas.
 */
const activeStripStore = createStore<{ audioSetAside: File | null }>()(() => ({
  audioSetAside: null,
}));

export const useActiveStrip = (): StripName => {
  const audioFile = useEditorStore((state) => selectAudio(state)?.file ?? null);
  const audioSetAside = useStore(
    activeStripStore,
    (state) => state.audioSetAside
  );
  return audioFile && audioFile !== audioSetAside ? "audio" : "video";
};

export const activateStrip = (strip: StripName) =>
  activeStripStore.setState({
    audioSetAside:
      strip === "video"
        ? (selectAudio(editorStore.getState())?.file ?? null)
        : null,
  });
