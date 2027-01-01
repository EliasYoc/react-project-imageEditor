import { playThroughSilentSwitch } from "../../lib/audio/playbackSession";

/*
 * El volumen con el que suena el video en el editor. En iOS, el de un `<video>`
 * siempre es 1 y cambiarlo no hace nada (`muted` sí funciona): allí el sonido
 * pasa por Web Audio, que sí puede bajarlo. Solo desde que hace falta, porque
 * a partir de ese momento el video solo suena si el contexto está en marcha.
 */

let canSetVolume: boolean | null = null;
const isVolumeSettable = () => {
  if (canSetVolume === null) {
    const probe = document.createElement("video");
    probe.volume = 0.5;
    canSetVolume = probe.volume === 0.5;
  }
  return canSetVolume;
};

let context: AudioContext | null = null;
/** Por dónde pasa el sonido de cada video en iOS. */
const gains = new WeakMap<HTMLVideoElement, GainNode>();

/** Pasa el sonido del video por Web Audio; ya no se puede deshacer. */
const connectGain = (video: HTMLVideoElement, volume: number) => {
  const audio = (context ??= new AudioContext());
  const gain = audio.createGain();
  gain.gain.value = volume;
  audio
    .createMediaElementSource(video)
    .connect(gain)
    .connect(audio.destination);
  gains.set(video, gain);
  // Al volver a la app, el video sigue solo y el contexto pudo quedar parado.
  video.addEventListener("play", () => void audio.resume());
  // El video se suelta al cerrar el documento (`releaseVideo`).
  video.addEventListener("emptied", () => {
    gain.disconnect();
    void audio.suspend();
  });
};

/** Pone el volumen del video, de 0 a 1. */
export const setVideoVolume = (video: HTMLVideoElement, volume: number) => {
  video.muted = volume === 0;
  if (isVolumeSettable()) {
    video.volume = volume;
    return;
  }
  const gain = gains.get(video);
  // Sin saltos (que suenan como un clic) al arrastrar el volumen.
  if (gain && context) {
    gain.gain.setTargetAtTime(volume, context.currentTime, 0.015);
  }
};

/**
 * Consigue que el volumen se oiga en iOS. Se llama en un toque (al reproducir
 * o al mover el volumen): solo entonces deja sonar a Web Audio.
 */
export const unlockVideoVolume = (video: HTMLVideoElement, volume: number) => {
  if (isVolumeSettable()) return;
  if (!gains.has(video)) {
    // Entero o en silencio, no hace falta.
    if (volume === 0 || volume === 1) return;
    // Apretar el dedo aún no cuenta como toque; soltarlo, sí.
    if (navigator.userActivation?.isActive === false) return;
    connectGain(video, volume);
  }
  playThroughSilentSwitch();
  void context?.resume();
};
