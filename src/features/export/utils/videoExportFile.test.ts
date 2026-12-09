import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ScratchFile } from "../../../lib/scratchFiles";
import type { EncodeVideoResult } from "./encodeVideo";

const scratch = vi.hoisted(() => ({
  canUseScratchFiles: vi.fn<() => Promise<boolean>>(),
  createScratchFile: vi.fn<() => Promise<ScratchFile>>(),
}));
vi.mock("../../../lib/scratchDirectory", () => ({
  canUseScratchFiles: scratch.canUseScratchFiles,
}));
vi.mock("../../../lib/scratchFiles", () => ({
  createScratchFile: scratch.createScratchFile,
}));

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
    expect(await withExportFile(encode)).toBe(done);
    expect(scratch.createScratchFile).toHaveBeenCalledWith("mp4");
    expect(encode).toHaveBeenCalledWith(first);
    // Se está entregando: la descarga aún puede estar leyéndolo.
    expect(first.remove).not.toHaveBeenCalled();

    await withExportFile(async (file) => {
      // Se borra antes de escribir el siguiente: nunca hay dos en el disco.
      expect(first.remove).toHaveBeenCalledTimes(1);
      expect(file).toBe(second);
      return done;
    });
    expect(second.remove).not.toHaveBeenCalled();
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
      await withExportFile(async () => result);
      expect(file.remove).toHaveBeenCalledTimes(1);
    }

    const file = fakeScratchFile();
    scratch.createScratchFile.mockResolvedValueOnce(file);
    await expect(
      withExportFile(() => Promise.reject(new Error("sin espacio")))
    ).rejects.toThrow("sin espacio");
    expect(file.remove).toHaveBeenCalledTimes(1);
  });

  it("si el navegador no deja escribir en el disco, va en memoria", async () => {
    const { withExportFile } = await load();
    scratch.canUseScratchFiles.mockResolvedValue(false);
    const encode = vi.fn().mockResolvedValue(done);
    await withExportFile(encode);
    expect(encode).toHaveBeenCalledWith(null);
    expect(scratch.createScratchFile).not.toHaveBeenCalled();
  });
});
