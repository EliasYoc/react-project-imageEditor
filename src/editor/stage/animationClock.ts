import type { VideoSource } from "../model/types";
import { editorStore } from "../store/editorStore";
import { selectVideo, selectVideoClip } from "../store/selectors";
import { onVideoFrame } from "./videoFrames";

/** Cuándo se pausó el reloj de la página (null: está en marcha). */
let pageClockPausedAt: number | null = null;
/** Lo que el reloj de la página lleva en pausa en total, en ms. */
let pageClockPausedTotal = 0;
/** A quién se avisa cuando se pausa (`onPageClockPause`). */
const pauseListeners = new Set<() => void>();

/**
 * El reloj de la página en segundos, sin el tiempo que estuvo en pausa: al
 * reanudarlo, cada animación sigue en el fotograma en que se quedó.
 */
const pageClockSeconds = () =>
  ((pageClockPausedAt ?? performance.now()) - pageClockPausedTotal) / 1000;

/**
 * El tiempo de las imágenes animadas (GIFs y stickers), en segundos.
 *
 * - Con un video de fondo, el del video, contado desde el principio de su
 *   trozo (`videoClip`): los GIFs van a su ritmo, se paran en pausa y saltan
 *   con él. Así el MP4 exportado, que empieza ahí, muestra lo mismo que el
 *   lienzo.
 * - Si no, el reloj de la página, que se para con `pauseAnimations`. No
 *   hace falta saber cuándo empezó: cada animación se repite por su cuenta.
 */
export const currentAnimationTime = (video: VideoSource | null) => {
  if (!video) return pageClockSeconds();
  const start = selectVideoClip(editorStore.getState())?.start ?? 0;
  return Math.max(0, video.element.currentTime - start);
};

/** Si las animaciones se quedan en el fotograma que muestran (`holdAnimations`). */
let areFramesHeld = false;
/** Las animaciones en marcha: al dejar de retenerlas, se ponen al día. */
const runningTicks = new Set<() => void>();

/**
 * Llama a `callback` en cada frame de la pantalla. Devuelve cómo parar, que
 * también vale desde dentro de `callback` (p. ej. el ▶ de las notificaciones
 * se para solo al terminar): ahí `handle` es el frame que ya corre, y sin
 * `isStopped` el bucle pediría otro y seguiría para siempre.
 */
const onEveryScreenFrame = (callback: () => void) => {
  let isStopped = false;
  let handle = requestAnimationFrame(function loop() {
    callback();
    if (!isStopped) handle = requestAnimationFrame(loop);
  });
  return () => {
    isStopped = true;
    cancelAnimationFrame(handle);
  };
};

/**
 * Llama a `callback` cuando puede cambiar el segundo del documento con un
 * video: en cada fotograma suyo, al saltar y al mover el principio de su
 * trozo, aunque el video no se mueva (p. ej. al deshacer). Devuelve cómo parar.
 */
const onVideoTime = (video: VideoSource, callback: () => void) => {
  const stopFrames = onVideoFrame(video.element, callback);
  const unsubscribe = editorStore.subscribe((state, previous) => {
    if (state.videoClip !== previous.videoClip) callback();
  });
  return () => {
    stopFrames();
    unsubscribe();
  };
};

/**
 * Llama a `onTick` con el tiempo cada vez que puede tocar otro fotograma: con
 * el del video (`onVideoTime`) o, sin video, en cada frame de la pantalla.
 * Devuelve la función para parar.
 */
export const onAnimationTick = (
  video: VideoSource | null,
  onTick: (seconds: number) => void
) => {
  const showCurrentFrame = () => onTick(currentAnimationTime(video));
  // La primera vez, siempre: un elemento nuevo no debe quedarse vacío.
  showCurrentFrame();
  const tick = () => {
    if (!areFramesHeld) showCurrentFrame();
  };
  runningTicks.add(tick);
  const stopTicking = video
    ? onVideoTime(video, tick)
    : onEveryScreenFrame(tick);
  return () => {
    runningTicks.delete(tick);
    stopTicking();
  };
};

/** Si el reloj de la página está en pausa. */
export const isPageClockPaused = () => pageClockPausedAt !== null;

/**
 * Avisa cuando el reloj de la página se pausa: se aprieta el lienzo, se abre un
 * panel, se empieza a escribir o se cambia de pestaña. Devuelve cómo dejar de
 * escuchar.
 */
export const onPageClockPause = (listener: () => void) => {
  pauseListeners.add(listener);
  return () => {
    pauseListeners.delete(listener);
  };
};

/** Para el reloj de la página. Devuelve cómo ponerlo en marcha otra vez. */
const pausePageClock = () => {
  const pausedAt = performance.now();
  pageClockPausedAt = pausedAt;
  for (const onPause of pauseListeners) onPause();
  return () => {
    pageClockPausedTotal += performance.now() - pausedAt;
    pageClockPausedAt = null;
  };
};

/**
 * Pausa el video del documento si se está reproduciendo. Devuelve cómo
 * reanudarlo: vuelve a reproducirse si se sigue en la misma sección (al salir
 * de Reproductor se queda en pausa, ver `watchVideo`) y nadie le dio a
 * reproducir mientras tanto (si se lo dio, ya decidió el usuario).
 */
const pausePlayingVideo = () => {
  const pausedState = editorStore.getState();
  const video = selectVideo(pausedState);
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
    const isStillThere =
      selectVideo(state) === video && state.mode === pausedState.mode;
    if (!isStillThere || wasPlayedMeanwhile) return;
    // `play` falla si el navegador no deja reproducir: se queda en pausa.
    void element.play().catch(() => {});
  };
};

/**
 * Algo que varios pueden pedir a la vez (p. ej. la pausa, con un panel
 * abierto mientras se escribe): `start` se hace con el primer pedido, y lo
 * que devuelve, cuando ya nadie lo pide. Cada pedido devuelve cómo
 * retirarlo.
 */
const shareBetweenRequests = (start: () => () => void) => {
  let requests = 0;
  let stop: (() => void) | null = null;
  return () => {
    requests += 1;
    if (requests === 1) stop = start();
    return () => {
      requests -= 1;
      if (requests > 0) return;
      stop?.();
      stop = null;
    };
  };
};

const requestPageClockPause = shareBetweenRequests(pausePageClock);
const requestVideoPause = shareBetweenRequests(pausePlayingVideo);
const requestFramesHold = shareBetweenRequests(() => {
  areFramesHeld = true;
  return () => {
    areFramesHeld = false;
    for (const tick of runningTicks) tick();
  };
});

/**
 * Pausa los GIFs y los stickers del lienzo: se para el reloj de la página y,
 * con un video en marcha, el video, que es su reloj. Devuelve cómo dejar de
 * pedirlo: cuando ya nadie lo pide, siguen desde el fotograma en que se
 * quedaron. Llamar a la función devuelta una sola vez.
 */
export const pauseAnimations = () => {
  const releasePageClock = requestPageClockPause();
  const releaseVideo = requestVideoPause();
  return () => {
    releasePageClock();
    releaseVideo();
  };
};

/** Capas abiertas que piden la pausa (`pauseAnimationsForOverlays`). */
let overlayPauseRequests = 0;
/** Pedidos de ver las animaciones en marcha con capas abiertas (`keepAnimationsRunning`). */
let keepRunningRequests = 0;
/** Cómo quitar la pausa de las capas, mientras está puesta. */
let releaseOverlayPause: (() => void) | null = null;

const updateOverlayPause = () => {
  const shouldPause = overlayPauseRequests > 0 && keepRunningRequests === 0;
  if (shouldPause && !releaseOverlayPause) {
    releaseOverlayPause = pauseAnimations();
  } else if (!shouldPause && releaseOverlayPause) {
    releaseOverlayPause();
    releaseOverlayPause = null;
  }
};

/** Un pedido que suma 1 a su contador y devuelve cómo restarlo. */
const countRequest = (count: (step: 1 | -1) => void) => () => {
  count(1);
  updateOverlayPause();
  return () => {
    count(-1);
    updateOverlayPause();
  };
};

/**
 * La pausa mientras hay un diálogo, un panel, un menú o un globo abierto:
 * como `pauseAnimations`, salvo mientras alguien pide verlas en marcha
 * (`keepAnimationsRunning`). Devuelve cómo dejar de pedirla; llamar a la
 * función devuelta una sola vez.
 */
export const pauseAnimationsForOverlays = countRequest((step) => {
  overlayPauseRequests += step;
});

/**
 * Las animaciones (y el video, que es su reloj) siguen aunque haya capas
 * abiertas: es para el panel Fondo con las manchas animadas, que hay que ver
 * moverse mientras se ajustan. No quita las otras pausas (escribir un texto,
 * apretar el lienzo). Devuelve cómo dejar de pedirlo; llamar a la función
 * devuelta una sola vez.
 */
export const keepAnimationsRunning = countRequest((step) => {
  keepRunningRequests += step;
});

/**
 * Deja quietos en pantalla los GIFs y los stickers, como `pauseAnimations`,
 * pero sin parar el video: es para mientras se aprieta el lienzo (dibujar,
 * arrastrar, pellizcar), y el video no debe cortarse con cada trazo. Con un
 * video en marcha, al soltar saltan al fotograma de su tiempo, el mismo que
 * tendrá el MP4. Llamar a la función devuelta una sola vez.
 */
export const holdAnimations = () => {
  const releasePageClock = requestPageClockPause();
  const releaseFrames = requestFramesHold();
  return () => {
    releasePageClock();
    releaseFrames();
  };
};
