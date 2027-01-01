import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createAudioClip } from "../../../editor/model/audioClip";
import {
  createInitialState,
  editorStore,
} from "../../../editor/store/editorStore";
import { createFakeVideoSource, mockObjectUrls } from "../../../test/video";
import { createDocumentCompositor } from "./documentCompositor";
import { encodeVideo } from "./encodeVideo";
import { exportVideo } from "./exportVideo";

// El codificador de verdad necesita WebCodecs, que jsdom no tiene.
vi.mock("./encodeVideo", () => ({ encodeVideo: vi.fn() }));
vi.mock("./documentCompositor", () => ({
  createDocumentCompositor: vi.fn(),
}));

const SIZE = { width: 1280, height: 720 };
const render = vi.fn();
const dispose = vi.fn();
const done = {
  status: "done",
  blob: new Blob(["video"], { type: "video/mp4" }),
  hasLostSound: false,
} as const;

const openVideo = () => {
  const video = createFakeVideoSource();
  editorStore.setState({
    ...createInitialState(),
    mode: "draw",
    canvasSize: SIZE,
    photo: {
      source: null,
      preview: null,
      mimeType: null,
      fileName: "clip",
      file: null,
      video,
    },
  });
  return video;
};

beforeEach(() => {
  mockObjectUrls();
  editorStore.setState(createInitialState());
  vi.mocked(createDocumentCompositor).mockReset();
  dispose.mockClear();
  vi.mocked(createDocumentCompositor).mockResolvedValue({ render, dispose });
  vi.mocked(encodeVideo).mockReset();
  vi.mocked(encodeVideo).mockResolvedValue(done);
});

afterEach(() => {
  Reflect.deleteProperty(navigator, "wakeLock");
});

describe("exportVideo", () => {
  it("codifica el archivo original al tamaño del documento y a los fps pedidos, componiendo cada fotograma", async () => {
    const video = openVideo();
    const onProgress = vi.fn();
    const { signal } = new AbortController();

    expect(await exportVideo({ onProgress, signal, frameRate: 30 })).toBe(done);
    expect(vi.mocked(createDocumentCompositor).mock.calls[0][1]).toEqual(SIZE);
    expect(encodeVideo).toHaveBeenCalledWith({
      file: video.file,
      size: SIZE,
      frameRate: 30,
      trim: null,
      volume: 1,
      music: null,
      renderFrame: render,
      onProgress,
      signal,
      // jsdom no tiene OPFS: el MP4 se arma en memoria.
      destination: null,
    });
  });

  it("recortado y con otro volumen, sale así; solo con otro volumen, entero", async () => {
    openVideo();
    const options = {
      onProgress: vi.fn(),
      signal: new AbortController().signal,
      frameRate: null,
    };
    editorStore.getState().setVideoClip({ start: 2, length: 3, volume: 0.5 });
    await exportVideo(options);
    expect(encodeVideo).toHaveBeenLastCalledWith(
      expect.objectContaining({ trim: { start: 2, end: 5 }, volume: 0.5 })
    );

    editorStore.getState().setVideoClip({ start: 0, length: 10, volume: 0 });
    await exportVideo(options);
    expect(encodeVideo).toHaveBeenLastCalledWith(
      expect.objectContaining({ trim: null, volume: 0 })
    );
  });

  it("el audio entra en su momento del trozo; sin volumen, no va", async () => {
    openVideo();
    const options = {
      onProgress: vi.fn(),
      signal: new AbortController().signal,
      frameRate: null,
    };
    const song = {
      ...createAudioClip({
        file: new File([""], "cancion.mp3"),
        title: "cancion",
        artist: null,
        cover: null,
        duration: 200,
      }),
      start: 30,
      length: 4,
      startsAt: 3,
    };
    editorStore.getState().setVideoClip({ start: 2, length: 3, volume: 1 });
    editorStore.getState().setAudio(song);
    await exportVideo(options);
    expect(vi.mocked(encodeVideo).mock.lastCall?.[0].music).toMatchObject({
      file: song.file,
      at: 1,
      window: { start: 30, length: 2, volume: 1, fadeOut: 0.5 },
    });

    editorStore.getState().setAudio({ ...song, volume: 0 });
    await exportVideo(options);
    expect(vi.mocked(encodeVideo).mock.lastCall?.[0].music).toBeNull();
  });

  it("pausa el video del lienzo antes de exportar", async () => {
    const video = openVideo();
    void video.element.play();
    await exportVideo({
      onProgress: vi.fn(),
      signal: new AbortController().signal,
      frameRate: null,
    });
    expect(video.element.paused).toBe(true);
  });

  it("mantiene la pantalla encendida mientras exporta, y la suelta al acabar", async () => {
    openVideo();
    const release = vi.fn().mockResolvedValue(undefined);
    const request = vi.fn().mockResolvedValue({ release });
    Object.defineProperty(navigator, "wakeLock", {
      configurable: true,
      value: { request },
    });
    vi.mocked(encodeVideo).mockImplementation(async () => {
      expect(request).toHaveBeenCalledWith("screen");
      expect(release).not.toHaveBeenCalled();
      return done;
    });

    await exportVideo({
      onProgress: vi.fn(),
      signal: new AbortController().signal,
      frameRate: null,
    });
    expect(release).toHaveBeenCalledTimes(1);
  });

  it("si el sistema no deja mantener la pantalla encendida, exporta igual", async () => {
    openVideo();
    Object.defineProperty(navigator, "wakeLock", {
      configurable: true,
      value: { request: vi.fn().mockRejectedValue(new Error("batería")) },
    });
    const result = await exportVideo({
      onProgress: vi.fn(),
      signal: new AbortController().signal,
      frameRate: null,
    });
    expect(result).toBe(done);
  });

  it("suelta la pantalla aunque la exportación falle", async () => {
    openVideo();
    const release = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "wakeLock", {
      configurable: true,
      value: { request: vi.fn().mockResolvedValue({ release }) },
    });
    vi.mocked(encodeVideo).mockRejectedValue(new Error("sin memoria"));
    await expect(
      exportVideo({
        onProgress: vi.fn(),
        signal: new AbortController().signal,
        frameRate: null,
      })
    ).rejects.toThrow("sin memoria");
    expect(release).toHaveBeenCalledTimes(1);
    // También se suelta lo que el compositor guarda (la escena de los GIFs).
    expect(dispose).toHaveBeenCalledTimes(1);
  });

  it("sin un video abierto, falla", async () => {
    await expect(
      exportVideo({
        onProgress: vi.fn(),
        signal: new AbortController().signal,
        frameRate: null,
      })
    ).rejects.toThrow("No hay un video abierto");
    expect(encodeVideo).not.toHaveBeenCalled();
  });
});
