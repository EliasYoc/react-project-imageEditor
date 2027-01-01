import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  createFakeVideoSource,
  mockObjectUrls,
  type FakeVideo,
} from "../../test/video";
import { editorStore } from "../store/editorStore";
import { selectVideo } from "../store/selectors";
import {
  currentAnimationTime,
  holdAnimations,
  keepAnimationsRunning,
  onAnimationTick,
  pauseAnimations,
  pauseAnimationsForOverlays,
} from "./animationClock";

/** Abre un documento con un video en marcha y lo devuelve. */
const openPlayingVideo = () => {
  const video = createFakeVideoSource();
  editorStore.getState().loadPhoto({
    source: null,
    preview: null,
    mimeType: null,
    fileName: "clip",
    file: null,
    video,
    size: { width: 640, height: 360 },
  });
  editorStore.getState().setMode("draw");
  void video.element.play();
  return video.element as FakeVideo;
};

beforeEach(() => {
  mockObjectUrls();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("pauseAnimations", () => {
  it("sin video, el tiempo se para y al reanudar sigue donde se quedó", () => {
    const now = vi.spyOn(performance, "now").mockReturnValue(10_000);
    const pausedTime = currentAnimationTime(null);

    const resume = pauseAnimations();
    now.mockReturnValue(15_000);
    expect(currentAnimationTime(null)).toBe(pausedTime);

    resume();
    now.mockReturnValue(16_000);
    // Un segundo después de reanudar, no seis.
    expect(currentAnimationTime(null)).toBeCloseTo(pausedTime + 1);
  });

  it("con dos pausas a la vez, sigue en pausa hasta que se quitan las dos", () => {
    const video = openPlayingVideo();
    // P. ej. el panel de estilo abierto mientras se escribe un texto.
    const resumeTyping = pauseAnimations();
    const resumePanel = pauseAnimations();

    resumeTyping();
    expect(video.paused).toBe(true);
    resumePanel();
    expect(video.paused).toBe(false);
  });

  it("pausa el video en marcha y al reanudar lo vuelve a reproducir", () => {
    const video = openPlayingVideo();

    const resume = pauseAnimations();
    expect(video.paused).toBe(true);

    resume();
    expect(video.paused).toBe(false);
  });

  it("no reproduce el video si el usuario lo tocó o si salió del editor", () => {
    const video = openPlayingVideo();
    // Lo reprodujo y lo volvió a pausar con el diálogo abierto.
    const resumeAfterUserPlay = pauseAnimations();
    void video.play();
    video.pause();
    resumeAfterUserPlay();
    expect(video.paused).toBe(true);

    void video.play();
    const resumeAfterHome = pauseAnimations();
    editorStore.getState().setMode("home");
    resumeAfterHome();
    expect(video.paused).toBe(true);
  });

  it("al cerrar un menú que llevó de Reproductor a Texto, sigue en pausa", () => {
    const video = openPlayingVideo();
    editorStore.getState().setMode("player");
    const resume = pauseAnimations();
    editorStore.getState().setMode("text");
    resume();
    expect(video.paused).toBe(true);
  });
});

describe("holdAnimations", () => {
  it("con un video en marcha, no lo para: las animaciones se quedan quietas y al soltar se ponen al día", () => {
    const video = openPlayingVideo();
    const onTick = vi.fn();
    const stopTicking = onAnimationTick(
      selectVideo(editorStore.getState()),
      onTick
    );
    expect(onTick).toHaveBeenLastCalledWith(0);

    const release = holdAnimations();
    // Un fotograma nuevo del video mientras se aprieta el lienzo.
    video.currentTime = 2;
    expect(video.paused).toBe(false);
    expect(onTick).toHaveBeenCalledTimes(1);

    release();
    expect(onTick).toHaveBeenLastCalledWith(2);
    stopTicking();
  });
});

describe("keepAnimationsRunning", () => {
  it("quita la pausa de los paneles mientras se pide, pero no la de escribir", () => {
    const video = openPlayingVideo();
    const closePanel = pauseAnimationsForOverlays();
    expect(video.paused).toBe(true);

    // El panel Fondo pasa a manchas animadas: todo sigue.
    const stopKeeping = keepAnimationsRunning();
    expect(video.paused).toBe(false);
    // Escribir un texto sí lo pausa.
    const stopTyping = pauseAnimations();
    expect(video.paused).toBe(true);
    stopTyping();
    expect(video.paused).toBe(false);

    // Vuelve a manchas quietas con el panel abierto: se pausa otra vez.
    stopKeeping();
    expect(video.paused).toBe(true);
    closePanel();
    expect(video.paused).toBe(false);
  });
});

describe("onAnimationTick", () => {
  it("sin video, se para también desde su propio tick", () => {
    // Los frames de la pantalla, a mano: cada `runFrame` es uno.
    const frames = new Map<number, FrameRequestCallback>();
    let nextHandle = 1;
    vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
      frames.set(nextHandle, callback);
      return nextHandle++;
    });
    vi.stubGlobal("cancelAnimationFrame", (handle: number) => {
      frames.delete(handle);
    });
    const runFrame = () => {
      const pending = [...frames.values()];
      frames.clear();
      for (const callback of pending) callback(0);
    };

    // Como el ▶ de las notificaciones, que se para solo al terminar.
    let ticks = 0;
    const stop = onAnimationTick(null, () => {
      ticks += 1;
      if (ticks === 3) stop();
    });
    for (let frame = 0; frame < 5; frame++) runFrame();

    expect(ticks).toBe(3);
    expect(frames.size).toBe(0);
    vi.unstubAllGlobals();
  });
});
