import { playThroughSilentSwitch } from "../../lib/audio/playbackSession";

/*
 * El volumen con el que suena el video en el editor. En un iPhone, el de un
 * `<video>` siempre es 1 y cambiarlo no hace nada (`muted` sí funciona): allí
 * el sonido pasa por Web Audio, que sí puede bajarlo. Solo desde que hace
 * falta, porque a partir de ese momento el video solo suena si el contexto está
 * en marcha.
 */

const PROBE_VOLUME = 0.5;
/**
 * Un `<video>` para saber si el volumen se puede cambiar. Se lee cada vez que
 * hace falta y no al ponerlo: Safari lo da por cambiado y lo devuelve a 1 un
 * momento después, sin avisar.
 */
const probe = document.createElement("video");
probe.volume = PROBE_VOLUME;
const isVolumeSettable = () => probe.volume === PROBE_VOLUME;

/** Entero o en silencio basta con el propio video. */
const needsGain = (volume: number) => volume > 0 && volume < 1;

/** Existe desde el primer toque que lo necesita (`unlockWebAudio`). */
let context: AudioContext | null = null;
/** Por dónde pasa el sonido de cada video en iOS. */
const gains = new WeakMap<HTMLVideoElement, GainNode>();

/** Pasa el sonido del video por Web Audio; ya no se puede deshacer. */
const connectGain = (
  audio: AudioContext,
  video: HTMLVideoElement,
  volume: number
) => {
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
  if (!context) return;
  const gain = gains.get(video);
  if (gain) {
    // Sin saltos (que suenan como un clic) al arrastrar el volumen.
    gain.gain.setTargetAtTime(volume, context.currentTime, 0.015);
  } else if (needsGain(volume)) {
    connectGain(context, video, volume);
  }
};

/**
 * Deja sonar a Web Audio, si el volumen lo necesita. iOS solo lo permite en un
 * toque, y arrastrar el slider puede no contar como tal: se llama al abrirlo, y
 * así el volumen ya se oye cambiar mientras se arrastra.
 */
export const unlockWebAudio = () => {
  if (isVolumeSettable()) return;
  // Sin un toque nacería parado, y el video conectado a él no se oiría.
  if (!context && navigator.userActivation?.isActive === false) return;
  context ??= new AudioContext();
  playThroughSilentSwitch();
  void context.resume();
};

/**
 * Consigue que el volumen se oiga en iOS al reproducir, aunque no se haya
 * abierto el slider (p. ej., tras «Seguir editando»).
 */
export const unlockVideoVolume = (video: HTMLVideoElement, volume: number) => {
  if (!gains.has(video) && !needsGain(volume)) return;
  unlockWebAudio();
  setVideoVolume(video, volume);
};
