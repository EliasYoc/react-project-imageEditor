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

export type PreviewStatus = "stopped" | "preparing" | "playing" | "paused";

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
/**
 * Donde se quedó al pausar: su segundo y el trozo ya preparado, para seguir
 * sin esperar (null si hay que prepararlo otra vez).
 */
let paused: { seconds: number; buffer: AudioBuffer | null } | null = null;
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

const isPlaying = () => previewStore.getState().status === "playing";

/** Si el contexto no volvió a sonar, queda en pausa: el botón vuelve a ser ▶. */
const pauseIfSilent = () => {
  if (isPlaying() && context?.state !== "running") pausePreview();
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
    const { status } = previewStore.getState();
    if (status === "paused") return;
    if (!wasRunning && status === "stopped") return;
    resumeContext();
    silenceCheck = setTimeout(pauseIfSilent, RESUME_TIMEOUT_MS);
  };
};

const audioOutput = () => {
  if (!context || !output) {
    context = new AudioContext();
    output = context.createGain();
    output.connect(context.destination);
    whilePageAway(pauseWhileAway);
    // Ni mientras se exporta un video: el sonido va al archivo. El trozo
    // preparado (hasta 23 MB) se suelta, para dejarle la memoria.
    editorStore.subscribe((state) => {
      if (state.status !== "exportingVideo") return;
      if (isPlaying()) pausePreview();
      else if (previewStore.getState().status === "preparing") stopPreview();
      if (paused) paused.buffer = null;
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
 * `pausePreview` o `stopPreview`, puede sonar sin gesto (al terminar de leer la onda o de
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

/**
 * Para el sonido y olvida por dónde iba, pero deja el contexto listo para
 * volver a sonar sin gesto.
 */
export const resetPreview = () => {
  request++;
  stopSource();
  paused = null;
  previewStore.setState({ status: "stopped" });
};

/** Como `resetPreview`, y suspende el contexto (no gasta batería sin sonar). */
export const stopPreview = () => {
  resetPreview();
  void context?.suspend();
};

/** Para el sonido, suspende el contexto y recuerda por dónde iba. */
const pausePreview = () => {
  const seconds = previewPosition();
  const buffer = source?.buffer ?? null;
  stopPreview();
  if (seconds === null) return;
  paused = { seconds, buffer };
  previewStore.setState({ status: "paused" });
};

export const setPreviewVolume = (volume: number) => {
  if (context && output) {
    // Sin saltos (que suenan como un clic) al arrastrar el volumen.
    output.gain.setTargetAtTime(volume, context.currentTime, 0.015);
  }
};

const prepareClip = async (clip: AudioClip) => {
  const { renderAudioWindow } = await import("../../../lib/audio/audioFile");
  return renderAudioWindow(clip.file, {
    ...clipWindow(clip),
    // El volumen va en vivo en `output`.
    volume: 1,
  });
};

/** Hace sonar el trozo en bucle, desde el segundo `from`. */
const playFrom = async (
  clip: AudioClip,
  from: number,
  prepared: AudioBuffer | null
) => {
  const id = ++request;
  stopSource();
  previewStore.setState({ status: "preparing" });
  try {
    const buffer = prepared ?? (await prepareClip(clip));
    if (id !== request) return;
    const audio = audioOutput();
    resumeContext();
    audio.output.gain.value = clip.volume;
    source = audio.context.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    source.connect(audio.output);
    source.start(0, from);
    startedAt = audio.context.currentTime - from;
    loopSeconds = buffer.duration;
    paused = null;
    previewStore.setState({ status: "playing" });
  } catch (error) {
    if (id === request) resetPreview();
    throw error;
  }
};

/** Prepara el trozo y lo hace sonar en bucle desde su inicio. */
export const playClip = (clip: AudioClip) => {
  paused = null;
  return playFrom(clip, 0, null);
};

/** El botón ▶/⏸: en pausa, sigue donde se quedó. */
export const togglePreview = (clip: AudioClip) => {
  if (isPlaying()) {
    pausePreview();
    return;
  }
  unlockPreview();
  void playFrom(clip, paused?.seconds ?? 0, paused?.buffer ?? null);
};

/**
 * Salta al segundo `seconds` del trozo. Si sonaba, sigue sonando desde ahí; en
 * pausa, solo cambia desde dónde seguirá.
 */
export const seekPreview = (clip: AudioClip, seconds: number) => {
  if (isPlaying()) void playFrom(clip, seconds, source?.buffer ?? null);
  else if (paused) {
    paused = { ...paused, seconds };
    // El toque pudo despertar el contexto (`unlockPreview`).
    void context?.suspend();
  }
};

/** Por dónde va el sonido, en segundos desde el inicio del trozo (null sin sonar). */
export const previewPosition = () => {
  if (!context || !source || loopSeconds <= 0) return null;
  return Math.max(0, context.currentTime - startedAt) % loopSeconds;
};

/** Como `previewPosition`, pero en pausa dice dónde se quedó. */
export const previewHead = () => previewPosition() ?? paused?.seconds ?? null;
