import type { AudioClip } from "../../../editor/model/types";
import { editorStore } from "../../../editor/store/editorStore";
import { loadWaveform, rememberWaveform } from "./waveform";

/**
 * Deja lista la onda del audio de un dibujo guardado. Si se guardó antes de
 * terminar de leerla (o con una versión que no medía las bandas), se lee
 * ahora.
 */
export const restoreWaveform = async ({
  file,
  duration,
  peaks,
  bandLevels,
}: AudioClip) => {
  if (peaks && bandLevels) {
    rememberWaveform(file, { peaks, bandLevels });
    return;
  }
  const read = await loadWaveform(file, duration);
  if (read) editorStore.getState().addAudioWaveform(file, read);
};
