import { useStore } from "zustand";
import { createStore } from "zustand/vanilla";
import { editorStore } from "../../../editor/store/editorStore";
import { selectAudio, selectVideo } from "../../../editor/store/selectors";

/** Las dos barras de Reproductor. */
export type StripName = "video" | "audio";

/**
 * La barra seleccionada, la única con asas (null: ninguna). Es de la vista: no
 * va en el documento ni en su historial.
 */
const selectedStripStore = createStore<{ strip: StripName | null }>()(() => ({
  strip: null,
}));

export const useSelectedStrip = () =>
  useStore(selectedStripStore, (state) => state.strip);

export const selectStrip = (strip: StripName | null) =>
  selectedStripStore.setState({ strip });

/**
 * Al abrir un video no hay ninguna barra seleccionada. Al añadirle un audio, o
 * si vuelve al deshacer, sale seleccionada la suya: se ven ya sus asas.
 * Devuelve cómo dejar de vigilar.
 */
export const watchSelectedStrip = () =>
  editorStore.subscribe((state, previous) => {
    if (selectVideo(state) !== selectVideo(previous)) {
      selectStrip(null);
      return;
    }
    const audioFile = selectAudio(state)?.file;
    if (audioFile === selectAudio(previous)?.file) return;
    if (audioFile) selectStrip("audio");
    else if (selectedStripStore.getState().strip === "audio") selectStrip(null);
  });
