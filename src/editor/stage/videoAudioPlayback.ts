import { useEffect } from "react";
import { clipWindow } from "../model/audioClip";
import type { AudioClip, VideoSource } from "../model/types";
import { audioInVideo, isSameSound } from "../model/videoAudio";
import { editorStore } from "../store/editorStore";
import { selectVideoClip } from "../store/selectors";
import { videoAudioContext } from "./videoAudioContext";

/*
 * El audio de un video mientras se ve en el editor. Suena con Web Audio porque
 * en un iPhone un `<audio>` pararía el `<video>`. El video manda: el audio
 * empieza, se para y salta con él, y si se desvía se vuelve a colocar.
 */

/** El audio se prepara en partes de este largo, en segundos. */
const CHUNK_SECONDS = 1;
/** Cuánto sonido se tiene preparado por delante: un audio entero no cabe. */
const READ_AHEAD_SECONDS = 3;
const READ_AHEAD_CHECK_MS = 300;
/** Lo que se puede desviar del video, en segundos, sin que se note. */
const MAX_DRIFT_SECONDS = 0.08;
const DRIFT_CHECK_MS = 250;
/** Lo que tarda en callar: cortarlo en seco suena a clic. */
const FADE_SECONDS = 0.02;
/** En pausa, cuánto se espera para dormir el contexto (gasta batería). */
const SUSPEND_DELAY_MS = 500;

const loadMixer = () => import("../../lib/audio/audioFile");

interface VideoMusic {
  /** El audio tal como suena con el trozo actual del video. */
  music: AudioClip;
  /** El segundo del video en el que empieza su trozo. */
  clipStart: number;
}

/** Lo que tiene que sonar ahora (null sin audio). */
const currentMusic = (): VideoMusic | null => {
  const state = editorStore.getState();
  const clip = selectVideoClip(state);
  if (!state.audio || !clip) return null;
  return { music: audioInVideo(state.audio, clip), clipStart: clip.start };
};

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Lo que tarda en oírse lo que el contexto da ahora (con Bluetooth, mucho). */
const latencyOf = ({ outputLatency, baseLatency }: AudioContext) =>
  outputLatency || baseLatency || 0;

/**
 * Hace sonar `music` al compás del video, que ya está en marcha, hasta que se
 * llama a `stop`. Si se desvía del video, llama a `onDrift`. Aquí los segundos
 * son los del trozo del video, como en `startsAt`.
 */
const playAlong = (
  audio: AudioContext,
  video: HTMLVideoElement,
  { music, clipStart }: VideoMusic,
  onDrift: () => void
) => {
  let isStopped = false;
  let driftCheck: ReturnType<typeof setInterval> | undefined;
  const nodes = new Set<AudioBufferSourceNode>();
  const output = audio.createGain();
  output.gain.value = music.volume;
  output.connect(audio.destination);

  /** El segundo que debe dar ahora el contexto para oírse a tiempo. */
  const neededSecond = () => video.currentTime - clipStart + latencyOf(audio);
  /** El segundo en el momento 0 del contexto. */
  let origin = 0;
  const playedSecond = () => origin + audio.currentTime;

  const watchDrift = () => {
    let driftsInARow = 0;
    driftCheck = setInterval(() => {
      const drift = Math.abs(playedSecond() - neededSecond());
      driftsInARow = drift > MAX_DRIFT_SECONDS ? driftsInARow + 1 : 0;
      // Una sola medida puede fallar, y volver a empezar se oye.
      if (driftsInARow >= 2) onDrift();
    }, DRIFT_CHECK_MS);
  };

  /** Programa la parte que empieza en el segundo `from`. */
  const schedule = (buffer: AudioBuffer, from: number) => {
    const late = Math.max(0, playedSecond() - from);
    if (late >= buffer.duration) return;
    const node = audio.createBufferSource();
    node.buffer = buffer;
    node.connect(output);
    node.onended = () => nodes.delete(node);
    nodes.add(node);
    node.start(from + late - origin, late);
  };

  const play = async () => {
    const { createSoundMix } = await loadMixer();
    // Sin un toque previo no llega a sonar: se queda esperando aquí.
    await audio.resume();
    if (isStopped) return;
    const end = music.startsAt + music.length;
    let from = Math.max(neededSecond(), music.startsAt);
    if (from >= end) return;
    // El volumen va en vivo en `output`.
    const window = { ...clipWindow(music), volume: 1 };
    const mix = await createSoundMix(
      [{ file: music.file, window, at: music.startsAt }],
      from
    );
    try {
      while (from < end && !isStopped) {
        const to = Math.min(from + CHUNK_SECONDS, end);
        const buffer = await mix.render(from, to);
        if (isStopped) return;
        if (!driftCheck) {
          // Ahora y no antes: mientras se preparaba, el video ya arrancó.
          origin = neededSecond() - audio.currentTime;
          watchDrift();
        }
        schedule(buffer, from);
        from = to;
        while (!isStopped && from - playedSecond() > READ_AHEAD_SECONDS) {
          await wait(READ_AHEAD_CHECK_MS);
        }
      }
    } finally {
      mix.dispose();
    }
  };
  void play();

  return {
    /** Si `next` es lo mismo que ya suena, salvo el volumen. */
    isPlaying: (next: VideoMusic) =>
      next.clipStart === clipStart && isSameSound(next.music, music),
    setVolume: (volume: number) => {
      output.gain.setTargetAtTime(volume, audio.currentTime, 0.015);
    },
    stop: () => {
      isStopped = true;
      clearInterval(driftCheck);
      const silentAt = audio.currentTime + FADE_SECONDS;
      output.gain.setTargetAtTime(0, audio.currentTime, FADE_SECONDS / 4);
      for (const node of nodes) node.stop(silentAt);
    },
  };
};

/** Los avisos del `<video>` con los que el audio puede empezar o callarse. */
const PLAYBACK_EVENTS = [
  "play",
  "playing",
  "pause",
  "waiting",
  "seeking",
  "seeked",
  "ended",
  "emptied",
];

/** El video avanza: no está en pausa, ni saltando, ni esperando datos. */
const isMoving = (video: HTMLVideoElement) =>
  !video.paused &&
  !video.ended &&
  !video.seeking &&
  video.readyState >= HTMLMediaElement.HAVE_FUTURE_DATA;

/**
 * Hace que el audio del documento suene con el video, también cuando cambian
 * el audio o el trozo. Devuelve cómo dejar de hacerlo.
 */
export const followVideoAudio = ({ element }: VideoSource) => {
  let playing: ReturnType<typeof playAlong> | null = null;
  let suspendTimer: ReturnType<typeof setTimeout> | undefined;

  const suspend = () => void videoAudioContext()?.suspend();
  const stop = () => {
    playing?.stop();
    playing = null;
  };
  const update = () => {
    if (!isMoving(element)) {
      if (!playing) return;
      stop();
      suspendTimer = setTimeout(suspend, SUSPEND_DELAY_MS);
      return;
    }
    const context = videoAudioContext();
    const current = currentMusic();
    if (playing || !context || !current) return;
    clearTimeout(suspendTimer);
    playing = playAlong(context, element, current, restart);
  };
  const restart = () => {
    stop();
    update();
  };

  // mediabunny se descarga ya: al reproducir, el audio entraría tarde.
  if (currentMusic()) void loadMixer();
  for (const type of PLAYBACK_EVENTS) element.addEventListener(type, update);
  const unsubscribe = editorStore.subscribe((state, previous) => {
    if (
      state.audio === previous.audio &&
      state.videoClip === previous.videoClip
    ) {
      return;
    }
    const current = currentMusic();
    if (playing && current && playing.isPlaying(current)) {
      // El volumen cambia sin volver a empezar.
      playing.setVolume(current.music.volume);
    } else {
      restart();
    }
  });
  update();
  return () => {
    unsubscribe();
    for (const type of PLAYBACK_EVENTS) {
      element.removeEventListener(type, update);
    }
    stop();
    clearTimeout(suspendTimer);
    suspend();
  };
};

/** `followVideoAudio` mientras el lienzo muestra `video`. */
export const useVideoAudioPlayback = (video: VideoSource | null) => {
  useEffect(
    function playAudioWithVideo() {
      return video ? followVideoAudio(video) : undefined;
    },
    [video]
  );
};
