import { useStore } from "zustand";
import { createStore } from "zustand/vanilla";
import type { AudioWaveform } from "../../../lib/audio/audioFile";

interface WaveformState {
  /** El archivo de la onda que se muestra. */
  file: File | null;
  /** La onda (ver `readAudioWaveform`); mientras se lee, la parte leída. */
  peaks: Float32Array | null;
  isComplete: boolean;
}

const waveformStore = createStore<WaveformState>()(() => ({
  file: null,
  peaks: null,
  isComplete: false,
}));

export const useWaveform = () => useStore(waveformStore);

/**
 * Las ondas ya leídas, por archivo: deshacer «Quitar audio» o «Cambiar
 * audio» no vuelve a leerlas.
 */
const finished = new WeakMap<File, AudioWaveform>();

let loading: {
  file: File;
  promise: Promise<AudioWaveform | null>;
  controller: AbortController;
} | null = null;

/** La onda de un audio de un dibujo guardado: no hay que volver a leerla. */
export const rememberWaveform = (file: File, waveform: AudioWaveform) =>
  void finished.set(file, waveform);

/**
 * Lee la onda de un archivo (o la toma de las ya leídas) y la muestra
 * mientras avanza. Leer otro archivo cancela el anterior, que devuelve null.
 */
export const loadWaveform = (
  file: File,
  duration: number
): Promise<AudioWaveform | null> => {
  const done = finished.get(file);
  if (done) {
    waveformStore.setState({ file, peaks: done.peaks, isComplete: true });
    return Promise.resolve(done);
  }
  if (loading?.file === file) return loading.promise;

  loading?.controller.abort();
  const controller = new AbortController();
  waveformStore.setState({ file, peaks: null, isComplete: false });
  const promise = import("../../../lib/audio/audioFile")
    .then(({ readAudioWaveform }) =>
      readAudioWaveform(file, {
        duration,
        signal: controller.signal,
        onProgress: (peaks) => {
          if (!controller.signal.aborted) {
            waveformStore.setState({ file, peaks, isComplete: false });
          }
        },
      })
    )
    .then((waveform) => {
      if (waveform) {
        finished.set(file, waveform);
        waveformStore.setState({
          file,
          peaks: waveform.peaks,
          isComplete: true,
        });
      }
      return waveform;
    })
    .finally(() => {
      if (loading?.controller === controller) loading = null;
    });
  loading = { file, promise, controller };
  return promise;
};
