import { afterEach, describe, expect, it, vi } from "vitest";
import {
  closeFrameDraft,
  cropFrameDraft,
  croppedSquare,
  getFrameDraft,
  getFramePhoto,
  loadFramePhoto,
  openFrameDraft,
  releaseFramePhotos,
} from "./framePhotos";

const { loadImageElement } = vi.hoisted(() => ({ loadImageElement: vi.fn() }));
vi.mock("../../../lib/loadImageElement", () => ({ loadImageElement }));
vi.mock("../../../lib/canvas", () => ({
  createCanvas: (size: object) => ({ ...size }),
  // jsdom no tiene canvas 2D.
  get2dContext: () => ({ clearRect: vi.fn(), drawImage: vi.fn() }),
}));

const CENTERED = { x: 0.5, y: 0.5, zoom: 1 };
const PHOTO = { naturalWidth: 3000, naturalHeight: 4000 };

afterEach(() => {
  releaseFramePhotos("blob:a");
  releaseFramePhotos("blob:b");
  closeFrameDraft();
  loadImageElement.mockReset();
});

describe("croppedSquare", () => {
  it("es el cuadrado más grande que cabe, donde diga el recorte", () => {
    const portrait = { width: 3000, height: 4000 };
    const at = (crop: object) =>
      croppedSquare(portrait, { ...CENTERED, ...crop });
    expect(at({ y: 0 })).toEqual({ x: 0, y: 0, side: 3000 });
    expect(at({ y: 1 })).toEqual({ x: 0, y: 1000, side: 3000 });
    // Al doble de cerca, la mitad de lado, y se puede mover en los dos ejes.
    expect(at({ zoom: 2 })).toEqual({ x: 750, y: 1250, side: 1500 });
    expect(at({ x: 1, y: 1, zoom: 2 })).toEqual({
      x: 1500,
      y: 2500,
      side: 1500,
    });
  });
});

describe("loadFramePhoto", () => {
  it("la recorta una vez, de 1024 px como mucho y sin ampliar una pequeña", async () => {
    loadImageElement.mockResolvedValue(PHOTO);
    expect(getFramePhoto("blob:a", CENTERED)).toBeNull();
    const photo = await loadFramePhoto("blob:a", CENTERED);
    expect(photo).toMatchObject({ width: 1024, height: 1024 });
    expect(await loadFramePhoto("blob:a", { ...CENTERED })).toBe(photo);
    expect(getFramePhoto("blob:a", CENTERED)).toBe(photo);
    expect(loadImageElement).toHaveBeenCalledTimes(1);

    loadImageElement.mockResolvedValue({ naturalWidth: 300, naturalHeight: 200 }); // prettier-ignore
    expect(await loadFramePhoto("blob:b", CENTERED)).toMatchObject({
      width: 200,
    });
  });

  it("abre las fotos de una en una, y un fallo no para a las demás ni se guarda", async () => {
    let fail: (error: Error) => void = () => undefined;
    loadImageElement.mockReturnValueOnce(
      new Promise((_, reject) => (fail = reject))
    );
    loadImageElement.mockResolvedValue(PHOTO);
    const first = loadFramePhoto("blob:a", CENTERED);
    const second = loadFramePhoto("blob:b", CENTERED);
    await Promise.resolve();
    expect(loadImageElement).toHaveBeenCalledTimes(1);
    fail(new Error("rota"));
    await expect(first).rejects.toThrow("rota");
    expect(await second).toMatchObject({ width: 1024 });
    expect(await loadFramePhoto("blob:a", CENTERED)).toMatchObject({
      width: 1024,
    });
  });

  it("guarda solo los últimos recortes de una foto, y ninguno al soltarla", async () => {
    loadImageElement.mockResolvedValue(PHOTO);
    const crops = [1, 1.5, 2, 2.5].map((zoom) => ({ ...CENTERED, zoom }));
    for (const crop of crops) await loadFramePhoto("blob:a", crop);
    expect(getFramePhoto("blob:a", crops[0])).toBeNull();
    expect(getFramePhoto("blob:a", crops[1])).not.toBeNull();
    releaseFramePhotos("blob:a");
    expect(getFramePhoto("blob:a", crops[3])).toBeNull();
  });
});

describe("la copia pequeña para mover la foto", () => {
  it("enseña el último recorte pedido, sin volver a abrir la foto", async () => {
    loadImageElement.mockResolvedValue(PHOTO);
    expect(await openFrameDraft("blob:a")).toEqual({
      width: 768,
      height: 1024,
    });
    const moved = { ...CENTERED, y: 0.2 };
    cropFrameDraft("blob:a", CENTERED);
    cropFrameDraft("blob:a", moved);
    expect(getFrameDraft("blob:a", moved)).not.toBeNull();
    expect(getFrameDraft("blob:a", CENTERED)).toBeNull();
    expect(getFrameDraft("blob:b", moved)).toBeNull();
    expect(loadImageElement).toHaveBeenCalledTimes(1);
    closeFrameDraft();
    expect(getFrameDraft("blob:a", moved)).toBeNull();
  });

  it("si se pasa a otra foto mientras se abre, solo queda la última", async () => {
    loadImageElement.mockResolvedValue(PHOTO);
    const first = openFrameDraft("blob:a");
    await Promise.all([first, openFrameDraft("blob:b")]);
    cropFrameDraft("blob:a", CENTERED);
    cropFrameDraft("blob:b", CENTERED);
    expect(getFrameDraft("blob:a", CENTERED)).toBeNull();
    expect(getFrameDraft("blob:b", CENTERED)).not.toBeNull();
  });
});
