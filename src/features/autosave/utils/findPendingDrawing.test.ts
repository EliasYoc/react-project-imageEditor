import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  createInitialState,
  editorStore,
} from "../../../editor/store/editorStore";
import { resetFakeDatabase } from "../../../test/idbKeyval";
import { listStoredIds, writeDrawing, writeFile } from "./drawingStorage";
import { findPendingDrawing, LEFTOVER_DAYS } from "./findPendingDrawing";
import { rememberTabDrawing, rememberedTabDrawing } from "./rememberedDrawing";
import { DRAWING_VERSION, type SavedDrawing } from "./savedDrawing";
import { heldDrawingId, releaseDrawing } from "./tabDrawing";

vi.mock("idb-keyval", () => import("../../../test/idbKeyval"));

const DAY_MS = 24 * 60 * 60 * 1000;

/** Los dibujos que tienen abiertos otras pestañas. */
let heldByOtherTabs: string[];

/** Web Locks, que jsdom no tiene: lo justo para saber si algo está ocupado. */
const locks = {
  request: async (
    name: string,
    options: { signal?: AbortSignal },
    callback: (lock: object | null) => unknown
  ) => {
    if (!heldByOtherTabs.includes(name.replace("dibujo:", ""))) {
      return callback({});
    }
    if (!options.signal) return callback(null);
    return new Promise((_, reject) =>
      options.signal?.addEventListener("abort", () =>
        reject(new Error("Se dejó de esperar"))
      )
    );
  },
};

const save = (id: string, daysAgo: number, version = DRAWING_VERSION) =>
  writeDrawing(id, {
    info: { version, savedAt: Date.now() - daysAgo * DAY_MS },
    drawing: {} as SavedDrawing,
    entries: new Map(),
  });

/** Busca el dibujo y espera también a que se borre lo que sobra. */
const find = async () => {
  const search = findPendingDrawing();
  await vi.runAllTimersAsync();
  return search;
};

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("navigator", { locks });
  heldByOtherTabs = [];
  resetFakeDatabase();
  sessionStorage.clear();
  editorStore.setState(createInitialState());
});

afterEach(() => {
  releaseDrawing();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("findPendingDrawing", () => {
  it("al recargar encuentra el de esta pestaña, aunque haya otro más reciente", async () => {
    await save("mío", 1);
    await save("reciente", 0);
    rememberTabDrawing("mío");
    expect(await find()).toBe("mío");
    expect(heldDrawingId()).toBe("mío");
  });

  it("en una pestaña nueva, el más reciente que no tenga abierto otra", async () => {
    await save("viejo", 2);
    await save("libre", 1);
    await save("ocupado", 0);
    heldByOtherTabs = ["ocupado"];
    expect(await find()).toBe("libre");
    expect(rememberedTabDrawing()).toBe("libre");
  });

  it("en una pestaña duplicada no toma el de la otra", async () => {
    await save("mío", 0);
    heldByOtherTabs = ["mío"];
    rememberTabDrawing("mío");
    expect(await find()).toBeNull();
    expect(await listStoredIds()).toEqual(["mío"]);
  });

  it("no ofrece uno guardado por una versión más nueva de la app", async () => {
    await save("futuro", 0, DRAWING_VERSION + 1);
    expect(await find()).toBeNull();
    expect(await listStoredIds()).toEqual(["futuro"]);
  });

  it("borra los olvidados y los que quedaron a medias, pero no el que encuentra ni los de otras pestañas", async () => {
    await save("mío", LEFTOVER_DAYS + 5);
    await save("abierto", LEFTOVER_DAYS + 5);
    await save("olvidado", LEFTOVER_DAYS + 1);
    await save("de ayer", 1);
    await writeFile("a medias", 1, new Blob(["x"]));
    heldByOtherTabs = ["abierto"];
    rememberTabDrawing("mío");
    expect(await find()).toBe("mío");
    expect((await listStoredIds()).sort()).toEqual([
      "abierto",
      "de ayer",
      "mío",
    ]);
  });
});
