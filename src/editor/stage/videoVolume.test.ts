import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createFakeVideo } from "../../test/video";

/** Un `<video>` de iOS: su volumen siempre es 1. */
const fixVolumeAtOne = () =>
  vi
    .spyOn(HTMLMediaElement.prototype, "volume", "get")
    .mockImplementation(() => 1);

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

/** El módulo recuerda si el volumen se puede cambiar: uno nuevo por test. */
const loadModule = async () => {
  vi.resetModules();
  return import("./videoVolume");
};

beforeEach(() => {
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
    const { setVideoVolume, unlockVideoVolume } = await loadModule();
    const video = createFakeVideo();
    setVideoVolume(video, 0.4);
    unlockVideoVolume(video, 0.4);
    expect(video.volume).toBe(0.4);
    expect(video.muted).toBe(false);
    setVideoVolume(video, 0);
    expect(video.muted).toBe(true);
    expect(AudioContext).not.toHaveBeenCalled();
  });

  it("en iOS pasa por Web Audio, pero solo desde que hace falta", async () => {
    fixVolumeAtOne();
    const { setVideoVolume, unlockVideoVolume } = await loadModule();
    const video = createFakeVideo();
    // Entero o en silencio: `muted` basta.
    for (const volume of [1, 0]) {
      setVideoVolume(video, volume);
      unlockVideoVolume(video, volume);
      expect(video.muted).toBe(volume === 0);
    }
    expect(AudioContext).not.toHaveBeenCalled();

    setVideoVolume(video, 0.5);
    unlockVideoVolume(video, 0.5);
    expect(audio.createMediaElementSource).toHaveBeenCalledTimes(1);
    expect(gainValue.value).toBe(0.5);
    expect(audio.resume).toHaveBeenCalled();

    // Un video solo admite una conexión: los siguientes cambios la usan.
    setVideoVolume(video, 1);
    unlockVideoVolume(video, 1);
    expect(audio.createMediaElementSource).toHaveBeenCalledTimes(1);
    expect(gainValue.setTargetAtTime).toHaveBeenLastCalledWith(1, 0, 0.015);
  });
});
