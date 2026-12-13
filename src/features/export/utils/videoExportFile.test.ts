import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ScratchFile } from "../../../lib/scratchFiles";
import type { EncodeVideoResult } from "./encodeVideo";

const scratch = vi.hoisted(() => ({
  canUseScratchFiles: vi.fn<() => Promise<boolean>>(),
  createScratchFile: vi.fn<() => Promise<ScratchFile>>(),
  removeUnusedScratchFiles: vi.fn<() => Promise<void>>(),
  hasFreeSpace: vi.fn<(bytes: number) => Promise<boolean>>(),
}));
vi.mock("../../../lib/scratchDirectory", () => ({
  canUseScratchFiles: scratch.canUseScratchFiles,
}));
vi.mock("../../../lib/scratchFiles", () => ({
  createScratchFile: scratch.createScratchFile,
  removeUnusedScratchFiles: scratch.removeUnusedScratchFiles,
  hasFreeSpace: scratch.hasFreeSpace,
}));

/** Lo que puede ocupar el video que se exporta en los tests. */
const BYTES = 50_000_000;

const done: EncodeVideoResult = {
  status: "done",
  blob: new Blob(["video"]),
  hasLostSound: false,
};

/** Un archivo de trabajo de mentira: solo importa si se borra. */
const fakeScratchFile = () =>
  ({
    writable: {} as FileSystemWritableFileStream,
    read: vi.fn(),
    remove: vi.fn().mockResolvedValue(undefined),
  }) satisfies ScratchFile;

/** El módulo, nuevo en cada test: recuerda la última exportación. */
const load = () => import("./videoExportFile");

beforeEach(() => {
  vi.resetModules();
  scratch.canUseScratchFiles.mockReset().mockResolvedValue(true);
  scratch.createScratchFile.mockReset();
  scratch.removeUnusedScratchFiles.mockReset().mockResolvedValue(undefined);
  scratch.hasFreeSpace.mockReset().mockResolvedValue(true);
});

describe("el archivo donde se exporta un video", () => {
  it("es uno nuevo del disco, y se queda hasta que empieza la siguiente exportación", async () => {
    const { withExportFile } = await load();
    const first = fakeScratchFile();
    const second = fakeScratchFile();
    scratch.createScratchFile
      .mockResolvedValueOnce(first)
      .mockResolvedValueOnce(second);

    const encode = vi.fn().mockResolvedValue(done);
    expect(await withExportFile(BYTES, encode)).toBe(done);
    expect(scratch.createScratchFile).toHaveBeenCalledWith("mp4");
    expect(encode).toHaveBeenCalledWith(first);
    // Se está entregando: la descarga aún puede estar leyéndolo.
    expect(first.remove).not.toHaveBeenCalled();

    await withExportFile(BYTES, async (file) => {
      // Se borra antes de escribir el siguiente: nunca hay dos en el disco.
      expect(first.remove).toHaveBeenCalledTimes(1);
      expect(file).toBe(second);
      return done;
    });
    expect(second.remove).not.toHaveBeenCalled();
  });

  it("antes de empezar borra lo que dejaron otras pestañas y mira si cabe", async () => {
    const { withExportFile } = await load();
    scratch.createScratchFile.mockResolvedValueOnce(fakeScratchFile());
    scratch.hasFreeSpace.mockImplementation(async () => {
      // Lo que se borra cuenta como espacio libre.
      expect(scratch.removeUnusedScratchFiles).toHaveBeenCalled();
      return true;
    });
    await withExportFile(BYTES, async () => done);
    expect(scratch.hasFreeSpace).toHaveBeenCalledWith(BYTES);
  });

  it("si no cabe en el disco, no empieza", async () => {
    const { withExportFile } = await load();
    scratch.hasFreeSpace.mockResolvedValue(false);
    const encode = vi.fn();
    expect(await withExportFile(BYTES, encode)).toEqual({
      status: "noSpace",
    });
    expect(encode).not.toHaveBeenCalled();
    expect(scratch.createScratchFile).not.toHaveBeenCalled();
  });

  it("si la exportación se cancela, no sale o falla, se borra enseguida", async () => {
    const { withExportFile } = await load();
    const results: EncodeVideoResult[] = [
      { status: "canceled" },
      { status: "unsupported" },
    ];
    for (const result of results) {
      const file = fakeScratchFile();
      scratch.createScratchFile.mockResolvedValueOnce(file);
      await withExportFile(BYTES, async () => result);
      expect(file.remove).toHaveBeenCalledTimes(1);
    }

    const file = fakeScratchFile();
    scratch.createScratchFile.mockResolvedValueOnce(file);
    await expect(
      withExportFile(BYTES, () => Promise.reject(new Error("sin espacio")))
    ).rejects.toThrow("sin espacio");
    expect(file.remove).toHaveBeenCalledTimes(1);
  });

  it("si el navegador no deja escribir en el disco, va en memoria", async () => {
    const { withExportFile } = await load();
    scratch.canUseScratchFiles.mockResolvedValue(false);
    const encode = vi.fn().mockResolvedValue(done);
    await withExportFile(BYTES, encode);
    expect(encode).toHaveBeenCalledWith(null);
    expect(scratch.createScratchFile).not.toHaveBeenCalled();
    expect(scratch.hasFreeSpace).not.toHaveBeenCalled();
  });
});
