import type { AudioClip } from "../../../editor/model/types";
import { editorStore } from "../../../editor/store/editorStore";
import { loadWaveform, rememberWaveform } from "./waveform";

/**
 * Deja lista la onda del audio de un dibujo guardado. Si se guardó antes de
 * terminar de leerla, se lee ahora.
 */
export const restoreWaveform = async ({ file, duration, peaks }: AudioClip) => {
  if (peaks) {
    rememberWaveform(file, peaks);
    return;
  }
  const read = await loadWaveform(file, duration);
  if (read) editorStore.getState().addAudioPeaks(file, read);
};
