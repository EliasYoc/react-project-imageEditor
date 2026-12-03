import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  createFakeVideoSource,
  mockObjectUrls,
  type FakeVideo,
} from "../../test/video";
import { editorStore } from "../store/editorStore";
import { currentAnimationTime, pauseAnimations } from "./animationClock";

/** Abre un documento con un video en marcha y lo devuelve. */
const openPlayingVideo = () => {
  const video = createFakeVideoSource();
  editorStore.getState().loadPhoto({
    source: null,
    preview: null,
    mimeType: null,
    fileName: "clip",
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
});
