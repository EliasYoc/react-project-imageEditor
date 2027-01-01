import { playThroughSilentSwitch } from "../../lib/audio/playbackSession";
import { editorStore } from "../store/editorStore";

/*
 * Aparte de `videoAudioPlayback`, que lo usa: reproducir el video con una tecla
 * está en el JavaScript del inicio, y lo demás solo hace falta en el editor.
 */

/** Uno para toda la app. Existe desde el primer toque que lo necesita. */
let context: AudioContext | null = null;

/** Por donde suena el audio del video (null si aún no se ha reproducido). */
export const videoAudioContext = () => context;

/**
 * Deja que suene el audio del video, si lo tiene. Se llama al reproducir, en
 * un toque (o una tecla): iOS no deja sonar a Web Audio de otra forma.
 */
export const unlockVideoAudio = () => {
  if (!editorStore.getState().audio) return;
  context ??= new AudioContext();
  playThroughSilentSwitch();
  void context.resume();
};
