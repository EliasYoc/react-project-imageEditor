import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createFakeVideo } from "../../test/video";

/**
 * El `<video>` de un iPhone: el volumen que se le pone se lee al momento, pero
 * vuelve a 1 en otra tarea.
 */
const revertVolumeLikeIOS = () => {
  const volumes = new WeakMap<HTMLMediaElement, number>();
  vi.spyOn(HTMLMediaElement.prototype, "volume", "get").mockImplementation(
    function (this: HTMLMediaElement) {
      return volumes.get(this) ?? 1;
    }
  );
  vi.spyOn(HTMLMediaElement.prototype, "volume", "set").mockImplementation(
    function (this: HTMLMediaElement, volume) {
      volumes.set(this, volume);
      setTimeout(() => volumes.delete(this));
    }
  );
};

const gainValue = { value: 1, setTargetAtTime: vi.fn() };
const audio = {
  currentTime: 0,
  destination: {},
  resume: vi.fn(async () => {}),
  suspend: vi.fn(async () => {}),
  createGain: vi.fn(() => ({
    gain: gainValue,
    connect: vi.fn(),
    disconnect: vi.fn(),
  })),
  createMediaElementSource: vi.fn(() => ({
    connect: vi.fn((node: unknown) => node),
  })),
};

/**
 * El módulo prueba al cargarse si el volumen se puede cambiar: uno nuevo por
 * test, y un momento para que Safari lo devuelva a 1.
 */
const loadModule = async () => {
  vi.resetModules();
  const module = await import("./videoVolume");
  await new Promise((resolve) => setTimeout(resolve));
  return module;
};

beforeEach(() => {
  gainValue.value = 1;
  vi.stubGlobal(
    "AudioContext",
    vi.fn(function FakeAudioContext() {
      return audio;
    })
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

describe("volumen del video", () => {
  it("se pone en el propio video, y a 0 lo silencia", async () => {
    const { setVideoVolume, unlockVideoVolume, unlockWebAudio } =
      await loadModule();
    const video = createFakeVideo();
    unlockWebAudio();
    setVideoVolume(video, 0.4);
    unlockVideoVolume(video, 0.4);
    expect(video.volume).toBe(0.4);
    expect(video.muted).toBe(false);
    setVideoVolume(video, 0);
    expect(video.muted).toBe(true);
    expect(AudioContext).not.toHaveBeenCalled();
  });

  it("en iOS, con el slider abierto, baja mientras se arrastra", async () => {
    revertVolumeLikeIOS();
    const { setVideoVolume, unlockWebAudio } = await loadModule();
    const video = createFakeVideo();
    unlockWebAudio();
    expect(audio.resume).toHaveBeenCalled();
    // Entero o en silencio, el sonido no pasa por Web Audio: `muted` basta.
    for (const volume of [1, 0]) {
      setVideoVolume(video, volume);
      expect(video.muted).toBe(volume === 0);
    }
    expect(audio.createMediaElementSource).not.toHaveBeenCalled();

    setVideoVolume(video, 0.5);
    expect(gainValue.value).toBe(0.5);
    // Un video solo admite una conexión: los siguientes cambios la usan.
    setVideoVolume(video, 1);
    expect(audio.createMediaElementSource).toHaveBeenCalledTimes(1);
    expect(gainValue.setTargetAtTime).toHaveBeenLastCalledWith(1, 0, 0.015);
  });

  it("en iOS, al reproducir con el volumen ya bajado, también se oye", async () => {
    revertVolumeLikeIOS();
    const { setVideoVolume, unlockVideoVolume } = await loadModule();
    const video = createFakeVideo();
    unlockVideoVolume(video, 1);
    // Al abrir el documento aún no hay un toque.
    setVideoVolume(video, 0.5);
    expect(AudioContext).not.toHaveBeenCalled();

    unlockVideoVolume(video, 0.5);
    expect(audio.createMediaElementSource).toHaveBeenCalledTimes(1);
    expect(gainValue.value).toBe(0.5);
    expect(audio.resume).toHaveBeenCalled();
  });
});
