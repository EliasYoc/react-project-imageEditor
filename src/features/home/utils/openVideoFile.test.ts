import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  createFakeVideo,
  mockObjectUrls,
  type FakeVideoOptions,
} from "../../../test/video";
import { isVideoFile, openVideoFile, VideoOpenError } from "./openVideoFile";

const canUseScratchFiles = vi.hoisted(() => vi.fn<() => Promise<boolean>>());
vi.mock("../../../lib/scratchDirectory", () => ({ canUseScratchFiles }));

/** Un ordenador o un móvil, que deja o no escribir en el disco. */
const setDevice = ({ disk, touch }: { disk: boolean; touch: boolean }) => {
  canUseScratchFiles.mockResolvedValue(disk);
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: touch && query === "(pointer: coarse)",
  }));
};

const file = new File(["x"], "playa.mp4", { type: "video/mp4" });

/** Hace que el próximo `<video>` que cree el código sea uno simulado. */
const nextVideo = (options?: FakeVideoOptions) => {
  const video = createFakeVideo(options);
  const createElement = document.createElement.bind(document);
  vi.spyOn(document, "createElement").mockImplementation(
    (tag: string, ...rest: []) =>
      tag === "video" ? video : createElement(tag, ...rest)
  );
  return video;
};

let urls: ReturnType<typeof mockObjectUrls>;

beforeEach(() => {
  urls = mockObjectUrls();
  vi.stubGlobal("VideoEncoder", class {});
  // Como jsdom: sin disco, el video exportado se arma en memoria.
  canUseScratchFiles.mockReset().mockResolvedValue(false);
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("abrir un video", () => {
  it("solo acepta videos", () => {
    expect(isVideoFile(file)).toBe(true);
    expect(isVideoFile(new File([""], "a.png", { type: "image/png" }))).toBe(
      false
    );
    expect(isVideoFile(null)).toBe(false);
  });

  it("lo prepara como fondo del documento, en pausa y con sonido", async () => {
    const video = nextVideo({ width: 1280, height: 720, duration: 12.5 });
    const photo = await openVideoFile(file);

    expect(photo).toMatchObject({
      source: null,
      preview: null,
      fileName: "playa",
      size: { width: 1280, height: 720 },
      video: { element: video, file, url: "blob:clip", duration: 12.5 },
    });
    expect(urls.createObjectURL).toHaveBeenCalledWith(file);
    expect(video.getAttribute("src")).toBe("blob:clip");
    // Sin `playsInline`, iOS lo abriría a pantalla completa.
    expect(video.playsInline).toBe(true);
    expect(video.muted).toBe(false);
    expect(video.paused).toBe(true);
    expect(urls.revokeObjectURL).not.toHaveBeenCalled();
  });

  it("espera a que lleguen los datos y el primer fotograma", async () => {
    const video = nextVideo({ readyState: 0 });
    let opened = false;
    const opening = openVideoFile(file).then((photo) => {
      opened = true;
      return photo;
    });

    video.readyState = 1;
    video.dispatchEvent(new Event("loadedmetadata"));
    await Promise.resolve();
    expect(opened).toBe(false);

    video.readyState = 2;
    video.dispatchEvent(new Event("loadeddata"));
    expect((await opening).video?.element).toBe(video);
  });

  it("si el primer fotograma no llega, lo fuerza reproduciendo en silencio", async () => {
    vi.useFakeTimers();
    const video = nextVideo({ readyState: 1 });
    vi.mocked(video.play).mockImplementation(async () => {
      expect(video.muted).toBe(true);
      video.readyState = 2;
    });
    const opening = openVideoFile(file);
    await vi.advanceTimersByTimeAsync(5000);

    await expect(opening).resolves.toMatchObject({ fileName: "playa" });
    expect(video.play).toHaveBeenCalledTimes(1);
    expect(video.pause).toHaveBeenCalled();
    expect(video.currentTime).toBe(0);
    expect(video.muted).toBe(false);
  });

  it("tras forzar el primer fotograma, espera a que el video vuelva al principio", async () => {
    vi.useFakeTimers();
    const video = nextVideo({ readyState: 1 });
    vi.mocked(video.play).mockImplementation(async () => {
      video.readyState = 4;
      // El navegador solo lo avisa una vez, y aquí ya nadie lo espera.
      video.dispatchEvent(new Event("loadeddata"));
    });
    // Como en Edge: al volver a 0 se queda sin fotograma hasta que llega.
    Object.defineProperty(video, "currentTime", {
      get: () => 0,
      set: () => {
        video.readyState = 1;
        setTimeout(() => {
          video.readyState = 4;
          video.dispatchEvent(new Event("seeked"));
        }, 100);
      },
    });
    const opening = openVideoFile(file).catch((error: unknown) => error);
    await vi.advanceTimersByTimeAsync(10_000);

    expect(await opening).toMatchObject({ fileName: "playa" });
  });

  it("si el navegador no puede abrirlo, falla y libera el archivo", async () => {
    const video = nextVideo({ readyState: 0 });
    const opening = openVideoFile(file);
    video.dispatchEvent(new Event("error"));

    await expect(opening).rejects.toThrow("No se pudo abrir el video");
    await expect(opening).rejects.toBeInstanceOf(VideoOpenError);
    expect(urls.revokeObjectURL).toHaveBeenCalledWith("blob:clip");
    expect(video.hasAttribute("src")).toBe(false);
    expect(video.load).toHaveBeenCalled();
  });

  it("un archivo sin imagen (solo sonido) o sin duración no se abre", async () => {
    nextVideo({ width: 0, height: 0 });
    await expect(openVideoFile(file)).rejects.toThrow(
      "No se pudo abrir el video"
    );
    vi.restoreAllMocks();
    nextVideo({ duration: Infinity });
    await expect(openVideoFile(file)).rejects.toThrow(
      "No se pudo abrir el video"
    );
  });

  it("un video demasiado largo se rechaza con su aviso (sin disco, más de 2 minutos)", async () => {
    nextVideo({ duration: 121.5 });
    await expect(openVideoFile(file)).rejects.toThrow(
      "El video dura más de 2 minutos"
    );
    expect(urls.revokeObjectURL).toHaveBeenCalledWith("blob:clip");
    vi.restoreAllMocks();
    // Las décimas de más de un video "de 2 minutos" no cuentan.
    nextVideo({ duration: 120.4 });
    await expect(openVideoFile(file)).resolves.toBeDefined();
  });

  it("si el video exportado se escribe en el disco, admite 20 minutos en un ordenador y 10 en un móvil", async () => {
    setDevice({ disk: true, touch: false });
    nextVideo({ duration: 19 * 60 });
    await expect(openVideoFile(file)).resolves.toBeDefined();
    vi.restoreAllMocks();
    nextVideo({ duration: 20 * 60 + 2 });
    await expect(openVideoFile(file)).rejects.toThrow(
      "El video dura más de 20 minutos"
    );

    vi.restoreAllMocks();
    setDevice({ disk: true, touch: true });
    nextVideo({ duration: 9 * 60 });
    await expect(openVideoFile(file)).resolves.toBeDefined();
    vi.restoreAllMocks();
    nextVideo({ duration: 10 * 60 + 2 });
    await expect(openVideoFile(file)).rejects.toThrow(
      "El video dura más de 10 minutos"
    );
  });

  it("sin WebCodecs avisa al abrir de que no se podrá exportar", async () => {
    vi.unstubAllGlobals();
    await expect(openVideoFile(file)).rejects.toThrow(
      "Este navegador no puede exportar video"
    );
    expect(urls.createObjectURL).not.toHaveBeenCalled();
  });
});
