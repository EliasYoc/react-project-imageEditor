import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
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
      renderFrame: render,
      onProgress,
      signal,
      // jsdom no tiene OPFS: el MP4 se arma en memoria.
      destination: null,
    });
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
