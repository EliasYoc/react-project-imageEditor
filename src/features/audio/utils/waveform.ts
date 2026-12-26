import { useStore } from "zustand";
import { createStore } from "zustand/vanilla";

interface WaveformState {
  /** El archivo de la onda que se muestra. */
  file: File | null;
  /** La onda (ver `readAudioPeaks`); mientras se lee, la parte leída. */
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
const finished = new WeakMap<File, Float32Array>();

let loading: {
  file: File;
  promise: Promise<Float32Array | null>;
  controller: AbortController;
} | null = null;

/** La onda de un audio de un dibujo guardado: no hay que volver a leerla. */
export const rememberWaveform = (file: File, peaks: Float32Array) =>
  void finished.set(file, peaks);

/**
 * Lee la onda de un archivo (o la toma de las ya leídas) y la muestra
 * mientras avanza. Leer otro archivo cancela el anterior, que devuelve null.
 */
export const loadWaveform = (
  file: File,
  duration: number
): Promise<Float32Array | null> => {
  const done = finished.get(file);
  if (done) {
    waveformStore.setState({ file, peaks: done, isComplete: true });
    return Promise.resolve(done);
  }
  if (loading?.file === file) return loading.promise;

  loading?.controller.abort();
  const controller = new AbortController();
  waveformStore.setState({ file, peaks: null, isComplete: false });
  const promise = import("../../../lib/audio/audioFile")
    .then(({ readAudioPeaks }) =>
      readAudioPeaks(file, {
        duration,
        signal: controller.signal,
        onProgress: (peaks) => {
          if (!controller.signal.aborted) {
            waveformStore.setState({ file, peaks, isComplete: false });
          }
        },
      })
    )
    .then((peaks) => {
      if (peaks) {
        finished.set(file, peaks);
        waveformStore.setState({ file, peaks, isComplete: true });
      }
      return peaks;
    })
    .finally(() => {
      if (loading?.controller === controller) loading = null;
    });
  loading = { file, promise, controller };
  return promise;
};
