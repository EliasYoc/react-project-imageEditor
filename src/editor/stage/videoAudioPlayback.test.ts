import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  createFakeVideoSource,
  mockObjectUrls,
  type FakeVideo,
} from "../../test/video";
import { createAudioClip } from "../model/audioClip";
import { editorStore } from "../store/editorStore";

/** Lo que se pide preparar, en segundos del trozo del video. */
const render = vi.fn(async (from: number, to: number) => ({
  duration: to - from,
}));
const createSoundMix = vi.fn(async () => ({ render, dispose: vi.fn() }));
vi.mock("../../lib/audio/audioFile", () => ({ createSoundMix }));

const gain = { value: 1, setTargetAtTime: vi.fn() };
const nodes: { start: ReturnType<typeof vi.fn>; stop: typeof vi.fn }[] = [];
const audio = {
  currentTime: 0,
  outputLatency: 0.1,
  destination: {},
  resume: vi.fn(async () => {}),
  suspend: vi.fn(async () => {}),
  createGain: () => ({ gain, connect: vi.fn() }),
  createBufferSource: () => {
    const node = { connect: vi.fn(), start: vi.fn(), stop: vi.fn() };
    nodes.push(node as never);
    return node;
  },
};
vi.stubGlobal(
  "AudioContext",
  vi.fn(function FakeAudioContext() {
    return audio;
  })
);
const { unlockVideoAudio } = await import("./videoAudioContext");
const { followVideoAudio } = await import("./videoAudioPlayback");

const state = () => editorStore.getState();
let video: FakeVideo;
let stopFollowing: () => void;

/** Suena del segundo 4 al 10 del trozo, desde el 30 de la canción. */
const song = {
  ...createAudioClip({
    file: new File([""], "cancion.mp3"),
    title: "cancion",
    artist: null,
    cover: null,
    duration: 200,
  }),
  start: 30,
  length: 6,
  startsAt: 4,
};

/** Pasa el tiempo en el video y en el contexto, que pueden ir distinto. */
const advance = async (seconds: number, { drift = 0 } = {}) => {
  audio.currentTime += seconds;
  // Sin el setter, que lo contaría como un salto.
  Object.defineProperty(video, "currentTime", {
    configurable: true,
    writable: true,
    value: video.currentTime + seconds + drift,
  });
  await vi.advanceTimersByTimeAsync(seconds * 1000);
};
const play = async () => {
  unlockVideoAudio();
  await video.play();
  await vi.advanceTimersByTimeAsync(0);
};

beforeEach(() => {
  vi.useFakeTimers();
  mockObjectUrls();
  nodes.length = 0;
  audio.currentTime = 50;
  const source = createFakeVideoSource({ duration: 20 });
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
  state().setAudio(song);
  video = source.element as FakeVideo;
  stopFollowing = followVideoAudio(source);
});

afterEach(() => {
  stopFollowing();
  vi.clearAllMocks();
  vi.useRealTimers();
});

describe("followVideoAudio", () => {
  it("a mitad del audio, suena desde donde va el video, adelantado lo que tarda en oírse", async () => {
    video.currentTime = 6;
    await play();
    expect(render.mock.calls[0]).toEqual([6.1, 7.1]);
    expect(createSoundMix).toHaveBeenCalledWith(
      [
        {
          file: song.file,
          at: 4,
          window: expect.objectContaining({ start: 30, length: 6, volume: 1 }),
        },
      ],
      6.1
    );
    // Cada parte, pegada a la anterior.
    expect(nodes[0].start.mock.calls[0][0]).toBeCloseTo(50);
    expect(nodes[0].start.mock.calls[0][1]).toBeCloseTo(0);
    expect(nodes[1].start.mock.calls[0][0]).toBeCloseTo(51);
  });

  it("con el principio del video recortado, cuenta desde donde empieza el trozo; al cambiarlo, se vuelve a colocar", async () => {
    state().setVideoClip({ start: 3, length: 12, volume: 1 });
    video.currentTime = 9;
    await play();
    expect(render.mock.calls[0]).toEqual([6.1, 7.1]);

    render.mockClear();
    state().setVideoClip({ start: 2, length: 12, volume: 1 });
    await vi.advanceTimersByTimeAsync(0);
    expect(render.mock.calls[0]).toEqual([7.1, 8.1]);
  });

  it("si el audio entra más tarde, espera su momento, y solo prepara lo que toca pronto", async () => {
    await play();
    expect(render.mock.calls).toEqual([[4, 5]]);
    expect(nodes[0].start.mock.calls[0][0]).toBeCloseTo(53.9);
    await advance(3);
    expect(render.mock.calls.at(-1)).toEqual([6, 7]);
  });

  it("en pausa o al saltar se calla, y al seguir empieza en el sitio nuevo", async () => {
    video.currentTime = 5;
    await play();
    video.pause();
    expect(nodes[0].stop).toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1000);
    expect(audio.suspend).toHaveBeenCalled();

    render.mockClear();
    video.currentTime = 8;
    await vi.advanceTimersByTimeAsync(0);
    expect(render).not.toHaveBeenCalled();
    await play();
    expect(render.mock.calls[0]).toEqual([8.1, 9.1]);
  });

  it("si se desvía del video, se vuelve a colocar; una medida suelta no cuenta", async () => {
    video.currentTime = 5;
    await play();
    createSoundMix.mockClear();
    await advance(0.25, { drift: 0.2 });
    await advance(0.25, { drift: -0.2 });
    await advance(0.5);
    expect(createSoundMix).not.toHaveBeenCalled();
    await advance(0.25, { drift: 0.2 });
    await advance(0.25);
    expect(createSoundMix).toHaveBeenCalledTimes(1);
  });

  it("el volumen cambia sin cortar el sonido; otro trozo sí vuelve a empezar", async () => {
    video.currentTime = 5;
    await play();
    createSoundMix.mockClear();
    state().setAudio({ ...song, volume: 0.3 });
    expect(gain.setTargetAtTime).toHaveBeenCalledWith(0.3, 50, 0.015);
    expect(createSoundMix).not.toHaveBeenCalled();

    state().setAudio({ ...song, start: 60 });
    await vi.advanceTimersByTimeAsync(0);
    expect(createSoundMix).toHaveBeenCalledTimes(1);
    state().setAudio(null);
    expect(nodes.at(-1)?.stop).toHaveBeenCalled();
  });
});
