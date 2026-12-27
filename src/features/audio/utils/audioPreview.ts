import { useStore } from "zustand";
import { createStore } from "zustand/vanilla";
import { clipWindow } from "../../../editor/model/audioClip";
import type { AudioClip } from "../../../editor/model/types";
import { followAudioPlayback } from "../../../editor/stage/audioPlaybackClock";
import { editorStore } from "../../../editor/store/editorStore";
import { whilePageAway } from "../../../lib/whilePageAway";

/*
 * La escucha del trozo elegido, con Web Audio: un único contexto para toda
 * la app. El trozo ya preparado (`renderAudioWindow`) suena en bucle, sin
 * huecos, y pasa por un `GainNode` con el volumen: en iOS no se puede
 * cambiar el volumen de un `<audio>`.
 */

export type PreviewStatus = "stopped" | "preparing" | "playing";

const previewStore = createStore<{ status: PreviewStatus }>()(() => ({
  status: "stopped",
}));

export const usePreviewStatus = () =>
  useStore(previewStore, (state) => state.status);

/** Safari 17 o posterior: que suene con el interruptor de silencio del iPhone. */
interface NavigatorWithAudioSession {
  audioSession?: { type: string };
}

let context: AudioContext | null = null;
let output: GainNode | null = null;
let source: AudioBufferSourceNode | null = null;
/** Segundo del contexto en que empezó el bucle, y lo que dura una vuelta. */
let startedAt = 0;
let loopSeconds = 0;
/** Sube con cada petición: un trozo que termina de prepararse tarde no suena. */
let request = 0;
/** Mientras el usuario está en otra pestaña o ventana, nada suena. */
let isAway = false;

/** Lo que se espera a que el contexto vuelva a sonar solo, en ms. */
const RESUME_TIMEOUT_MS = 1000;
let silenceCheck: ReturnType<typeof setTimeout> | undefined;

/** El contexto se despierta, salvo si el usuario está fuera de la página. */
const resumeContext = () => {
  if (!isAway) void context?.resume();
};

/** Si el contexto no volvió a sonar, el botón vuelve a ser ▶. */
const stopIfSilent = () => {
  const isPlaying = previewStore.getState().status === "playing";
  if (isPlaying && context?.state !== "running") stopPreview();
};

/**
 * El usuario deja la página (`whilePageAway`): el contexto se suspende, y con
 * él se para su reloj. Al volver, lo que sonaba sigue donde se quedó, si el
 * navegador deja que suene sin un toque.
 */
const pauseWhileAway = () => {
  const wasRunning = context?.state === "running";
  isAway = true;
  clearTimeout(silenceCheck);
  void context?.suspend();
  return () => {
    isAway = false;
    if (!wasRunning && previewStore.getState().status === "stopped") return;
    resumeContext();
    silenceCheck = setTimeout(stopIfSilent, RESUME_TIMEOUT_MS);
  };
};

const audioOutput = () => {
  if (!context || !output) {
    context = new AudioContext();
    output = context.createGain();
    output.connect(context.destination);
    whilePageAway(pauseWhileAway);
    // Ni mientras se exporta un video: el sonido va al archivo.
    editorStore.subscribe((state) => {
      if (state.status === "exportingVideo") stopPreview();
    });
    // La tarjeta de la canción y las notificaciones van al compás de lo que
    // suena.
    followAudioPlayback(previewPosition);
  }
  return { context, output };
};

/**
 * Se llama en un toque (o una tecla): iOS solo deja sonar un contexto creado o
 * reanudado durante un gesto. Después, mientras no se pare con
 * `stopPreview`, puede sonar sin gesto (al terminar de leer la onda o de
 * mover el trozo).
 */
export const unlockPreview = () => {
  const session = (navigator as NavigatorWithAudioSession).audioSession;
  if (session) session.type = "playback";
  audioOutput();
  resumeContext();
};

const stopSource = () => {
  if (!source) return;
  source.stop();
  source.disconnect();
  source = null;
};

/** Para el sonido, pero deja el contexto listo para volver a sonar sin gesto. */
export const pausePreview = () => {
  request++;
  stopSource();
  previewStore.setState({ status: "stopped" });
};

/** Para el sonido y suspende el contexto (no gasta batería sin sonar). */
export const stopPreview = () => {
  pausePreview();
  void context?.suspend();
};

export const setPreviewVolume = (volume: number) => {
  if (context && output) {
    // Sin saltos (que suenan como un clic) al arrastrar el volumen.
    output.gain.setTargetAtTime(volume, context.currentTime, 0.015);
  }
};

/** Prepara el trozo y lo hace sonar en bucle desde su inicio. */
export const playClip = async (clip: AudioClip) => {
  const id = ++request;
  stopSource();
  previewStore.setState({ status: "preparing" });
  try {
    const { renderAudioWindow } = await import("../../../lib/audio/audioFile");
    const buffer = await renderAudioWindow(clip.file, {
      ...clipWindow(clip),
      // El volumen va en vivo en `output`.
      volume: 1,
    });
    if (id !== request) return;
    const audio = audioOutput();
    resumeContext();
    audio.output.gain.value = clip.volume;
    source = audio.context.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    source.connect(audio.output);
    source.start();
    startedAt = audio.context.currentTime;
    loopSeconds = buffer.duration;
    previewStore.setState({ status: "playing" });
  } catch (error) {
    if (id === request) previewStore.setState({ status: "stopped" });
    throw error;
  }
};

/** Por dónde va el sonido, en segundos desde el inicio del trozo (null sin sonar). */
export const previewPosition = () => {
  if (!context || !source || loopSeconds <= 0) return null;
  return Math.max(0, context.currentTime - startedAt) % loopSeconds;
};
