import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  createFakeVideoSource,
  mockObjectUrls,
  type FakeVideo,
} from "../../test/video";
import { editorStore } from "../store/editorStore";
import { selectVideo } from "../store/selectors";
import { currentAnimationTime, onAnimationTick } from "./animationClock";
import { followVideoClip } from "./videoClipPlayback";

const state = () => editorStore.getState();
let stopFollowing: () => void;
let video: FakeVideo;

beforeEach(() => {
  mockObjectUrls();
  const source = createFakeVideoSource({ duration: 10 });
  state().loadPhoto({
    source: null,
    preview: null,
    mimeType: null,
    fileName: "clip",
    file: null,
    video: source,
    size: { width: 640, height: 360 },
  });
  state().setMode("player");
  video = source.element as FakeVideo;
  stopFollowing = followVideoClip(source);
});

afterEach(() => stopFollowing());

/** Llega un fotograma del video. */
const showFrameAt = (seconds: number) => {
  video.currentTime = seconds;
};

describe("followVideoClip", () => {
  it("al llegar al final del trozo se para justo ahí", () => {
    state().setVideoClip({ start: 2, length: 3, volume: 1 });
    void video.play();
    showFrameAt(4.9);
    expect(video.paused).toBe(false);
    showFrameAt(5.02);
    expect(video.paused).toBe(true);
    expect(video.currentTime).toBe(5);
  });

  it("si el trozo cambia y el video se queda fuera, va a su borde más cercano", () => {
    video.currentTime = 1;
    state().setVideoClip({ start: 2, length: 3, volume: 1 });
    expect(video.currentTime).toBe(2);

    state().setVideoClip({ start: 0, length: 1.5, volume: 1 });
    expect(video.currentTime).toBe(1.5);

    // Dentro del trozo no se mueve.
    state().undoVideo();
    expect(video.currentTime).toBe(2);
    state().undoVideo();
    expect(video.currentTime).toBe(2);
  });
});

it("el video suena con el volumen del trozo, también al deshacer", () => {
  state().setVideoClip({ start: 0, length: 10, volume: 0.3 });
  expect(video.volume).toBe(0.3);
  state().setVideoClip({ start: 0, length: 10, volume: 0 });
  expect(video.muted).toBe(true);
  state().undoVideo();
  expect(video.muted).toBe(false);
  expect(video.volume).toBe(0.3);
});

describe("el segundo 0 del documento", () => {
  it("es el principio del trozo, y al cambiarlo se avisa aunque el video no se mueva", () => {
    const source = selectVideo(state());
    video.currentTime = 4;
    const onTick = vi.fn();
    const stopTicking = onAnimationTick(source, onTick);
    expect(onTick).toHaveBeenLastCalledWith(4);

    state().setVideoClip({ start: 3, length: 5, volume: 1 });
    expect(video.currentTime).toBe(4);
    expect(onTick).toHaveBeenLastCalledWith(1);
    expect(currentAnimationTime(source)).toBe(1);

    state().undoVideo();
    expect(onTick).toHaveBeenLastCalledWith(4);
    stopTicking();
  });
});
