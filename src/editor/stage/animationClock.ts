import type { VideoSource } from "../model/types";
import { editorStore } from "../store/editorStore";
import { selectVideo } from "../store/selectors";
import { onVideoFrame } from "./videoFrames";

/** Cuándo se pausó el reloj de la página (null: está en marcha). */
let pageClockPausedAt: number | null = null;
/** Lo que el reloj de la página lleva en pausa en total, en ms. */
let pageClockPausedTotal = 0;

/**
 * El reloj de la página en segundos, sin el tiempo que estuvo en pausa: al
 * reanudarlo, cada animación sigue en el fotograma en que se quedó.
 */
const pageClockSeconds = () =>
  ((pageClockPausedAt ?? performance.now()) - pageClockPausedTotal) / 1000;

/**
 * El tiempo de las imágenes animadas (GIFs y stickers), en segundos.
 *
 * - Con un video de fondo, el del video: los GIFs van a su ritmo, se paran
 *   en pausa y saltan con la barra de tiempo. Así el MP4 exportado muestra
 *   lo mismo que el lienzo.
 * - Si no, el reloj de la página, que se para con `pauseAnimations`. No
 *   hace falta saber cuándo empezó: cada animación se repite por su cuenta.
 */
export const currentAnimationTime = (video: VideoSource | null) =>
  video ? video.element.currentTime : pageClockSeconds();

/**
 * Llama a `onTick` con el tiempo cada vez que puede tocar otro fotograma: en
 * cada fotograma del video (y al saltar) o, sin video, en cada frame de la
 * pantalla. Devuelve la función para parar.
 */
export const onAnimationTick = (
  video: VideoSource | null,
  onTick: (seconds: number) => void
) => {
  const tick = () => onTick(currentAnimationTime(video));
  tick();
  if (video) return onVideoFrame(video.element, tick);

  let handle = requestAnimationFrame(function loop() {
    tick();
    handle = requestAnimationFrame(loop);
  });
  return () => cancelAnimationFrame(handle);
};

/** Para el reloj de la página. Devuelve cómo ponerlo en marcha otra vez. */
const pausePageClock = () => {
  const pausedAt = performance.now();
  pageClockPausedAt = pausedAt;
  return () => {
    pageClockPausedTotal += performance.now() - pausedAt;
    pageClockPausedAt = null;
  };
};

/**
 * Pausa el video del documento si se está reproduciendo. Devuelve cómo
 * reanudarlo: vuelve a reproducirse si sigue en el editor y nadie le dio a
 * reproducir mientras tanto (si se lo dio, ya decidió el usuario).
 */
const pausePlayingVideo = () => {
  const video = selectVideo(editorStore.getState());
  if (!video || video.element.paused || video.element.ended) return () => {};

  const { element } = video;
  element.pause();
  let wasPlayedMeanwhile = false;
  const onPlay = () => {
    wasPlayedMeanwhile = true;
  };
  element.addEventListener("play", onPlay);

  return () => {
    element.removeEventListener("play", onPlay);
    const state = editorStore.getState();
    const isStillInEditor =
      selectVideo(state) === video && state.mode !== "home";
    if (!isStillInEditor || wasPlayedMeanwhile) return;
    // `play` falla si el navegador no deja reproducir: se queda en pausa.
    void element.play().catch(() => {});
  };
};

/** Para el reloj de la página y el video. Devuelve cómo ponerlos en marcha. */
const stopClocks = () => {
  const resumePageClock = pausePageClock();
  const resumeVideo = pausePlayingVideo();
  return () => {
    resumePageClock();
    resumeVideo();
  };
};

/** Cuántos piden ahora la pausa (p. ej. un panel abierto mientras se escribe). */
let pauseRequests = 0;
/** Cómo reanudar, mientras alguien pida la pausa. */
let resumeClocks: (() => void) | null = null;

/**
 * Pausa los GIFs y los stickers del lienzo: se para el reloj de la página y,
 * con un video en marcha, el video, que es su reloj. Devuelve cómo dejar de
 * pedirlo: cuando ya nadie lo pide, siguen desde el fotograma en que se
 * quedaron. Llamar a la función devuelta una sola vez.
 */
export const pauseAnimations = () => {
  pauseRequests += 1;
  if (pauseRequests === 1) resumeClocks = stopClocks();
  return () => {
    pauseRequests -= 1;
    if (pauseRequests > 0) return;
    resumeClocks?.();
    resumeClocks = null;
  };
};
