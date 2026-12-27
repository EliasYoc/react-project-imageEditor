import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { toastStore } from "../../../components/ui/Toast";
import { createStroke } from "../../../editor/model/factories";
import { createEditorStore } from "../../../editor/store/editorStore";
import {
  clearTextDraft,
  setTextDraft,
} from "../../../editor/stage/textEditor/textDraftStore";
import { failWrites, resetFakeDatabase } from "../../../test/idbKeyval";
import { createFakeVideoSource } from "../../../test/video";
import { saveStatusStore } from "../stores/saveStatusStore";
import { listDrawings, readDrawing } from "./drawingStorage";
import {
  createDrawingSaver,
  MAX_SAVE_DELAY_MS,
  SAVE_DELAY_MS,
} from "./drawingSaver";
import { rememberedTabDrawing } from "./rememberedDrawing";
import { releaseDrawing } from "./tabDrawing";

vi.mock("idb-keyval", () => import("../../../test/idbKeyval"));
vi.mock("../../home", () => ({}));

let store: ReturnType<typeof createEditorStore>;
let saver: ReturnType<typeof createDrawingSaver>;
let stop: () => void;
const state = () => store.getState();

const addStroke = () =>
  state().addStroke({
    ...createStroke({
      brush: "pen",
      settings: { size: 10, opacity: 1, stabilizer: 0 },
      color: { r: 0, g: 0, b: 0, a: 1 },
    }),
    points: [{ x: 0, y: 0, pressure: 0.5 }],
  });

/** Cuántas entradas tiene guardadas el documento abierto (null = sin guardar). */
const savedLogLength = async () => {
  const saved = await readDrawing(state().documentId ?? "");
  return saved && saved.drawing.current.log.length;
};

const setPageVisibility = (visibility: DocumentVisibilityState) => {
  vi.spyOn(document, "visibilityState", "get").mockReturnValue(visibility);
  document.dispatchEvent(new Event("visibilitychange"));
};

const isOutOfSpace = () => saveStatusStore.getState().isOutOfSpace;

beforeEach(() => {
  vi.useFakeTimers();
  resetFakeDatabase();
  sessionStorage.clear();
  toastStore.setState({ toasts: [] });
  saveStatusStore.setState({ isOutOfSpace: false });
  store = createEditorStore();
  saver = createDrawingSaver(store);
  stop = saver.watch();
  state().newDocument({ width: 100, height: 100 });
});

afterEach(() => {
  stop();
  releaseDrawing();
  clearTextDraft();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("guardar solo", () => {
  it("guarda un momento después del último cambio, y un lienzo sin tocar no se guarda", async () => {
    await vi.advanceTimersByTimeAsync(SAVE_DELAY_MS);
    expect(await listDrawings()).toEqual([]);
    expect(rememberedTabDrawing()).toBeNull();

    addStroke();
    await vi.advanceTimersByTimeAsync(SAVE_DELAY_MS - 1);
    addStroke();
    await vi.advanceTimersByTimeAsync(SAVE_DELAY_MS - 1);
    expect(await savedLogLength()).toBeNull();
    await vi.advanceTimersByTimeAsync(1);
    expect(await savedLogLength()).toBe(2);
    expect(rememberedTabDrawing()).toBe(state().documentId);
  });

  it("si los cambios no paran, guarda cada pocos segundos", async () => {
    const step = SAVE_DELAY_MS / 2;
    for (let time = 0; time < MAX_SAVE_DELAY_MS; time += step) {
      expect(await savedLogLength()).toBeNull();
      addStroke();
      await vi.advanceTimersByTimeAsync(step);
    }
    expect(await savedLogLength()).not.toBeNull();
  });

  it("al ocultarse la página guarda enseguida, también lo que se está escribiendo", async () => {
    addStroke();
    const id = state().addText({ x: 1, y: 1 }, 20);
    setTextDraft(id, "a medias");
    setPageVisibility("hidden");
    await vi.advanceTimersByTimeAsync(0);
    expect(await savedLogLength()).toBe(2);
  });

  it("empezar otro documento, o vaciarlo del todo, borra el guardado", async () => {
    addStroke();
    await saver.saveNow();
    const first = state().documentId;

    state().newDocument({ width: 50, height: 50 });
    addStroke();
    expect(await saver.saveNow()).toBe(true);
    expect((await listDrawings()).map(({ id }) => id)).toEqual([
      state().documentId,
    ]);
    expect(state().documentId).not.toBe(first);

    state().resetDrawing();
    await saver.saveNow();
    expect(await listDrawings()).toEqual([]);
    expect(rememberedTabDrawing()).toBeNull();

    // Y si se sigue dibujando, se guarda entero otra vez.
    addStroke();
    await saver.saveNow();
    expect(await savedLogLength()).toBe(1);
  });

  it("un lienzo que se borró con «Borrar el dibujo» sigue guardado, para poder deshacerlo", async () => {
    addStroke();
    state().clearLog();
    await saver.saveNow();
    const saved = await readDrawing(state().documentId ?? "");
    expect(saved?.drawing.current.log).toEqual([]);
    expect(saved?.drawing.past.map(({ log }) => log.length)).toEqual([0, 1]);
  });

  it("un video que no cabe se avisa una vez y solo se reintenta al volver a la app; otro documento sí se guarda", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    let quota = 100;
    const estimate = vi.fn(async () => ({ quota, usage: 99 }));
    vi.stubGlobal("navigator", { storage: { estimate } });
    const video = createFakeVideoSource();
    state().loadPhoto({
      source: null,
      preview: null,
      mimeType: null,
      fileName: "fiesta",
      file: null,
      video: { ...video, file: new File(["demasiado"], "fiesta.mp4") },
      size: { width: 640, height: 360 },
    });
    expect(await saver.saveNow()).toBe(false);
    addStroke();
    await vi.advanceTimersByTimeAsync(MAX_SAVE_DELAY_MS);
    expect(await saver.saveNow()).toBe(false);
    expect(estimate).toHaveBeenCalledOnce();
    expect(isOutOfSpace()).toBe(true);

    // Vuelve sin haber liberado espacio: se intenta, pero no se avisa otra vez.
    setPageVisibility("hidden");
    setPageVisibility("visible");
    await vi.advanceTimersByTimeAsync(0);
    expect(estimate).toHaveBeenCalledTimes(2);
    expect(isOutOfSpace()).toBe(true);
    expect(toastStore.getState().toasts).toMatchObject([
      {
        title:
          "No hay espacio para guardar este video: si recargas la página, se perderá",
      },
    ]);
    expect(rememberedTabDrawing()).toBeNull();

    state().newDocument({ width: 50, height: 50 });
    addStroke();
    expect(await saver.saveNow()).toBe(true);
    expect(await savedLogLength()).toBe(1);
    expect(isOutOfSpace()).toBe(false);

    // Con espacio, el video se guarda al volver, y después con cada cambio.
    state().loadPhoto({
      source: null,
      preview: null,
      mimeType: null,
      fileName: "fiesta",
      file: null,
      video: { ...video, file: new File(["demasiado"], "fiesta.mp4") },
      size: { width: 640, height: 360 },
    });
    addStroke();
    expect(await saver.saveNow()).toBe(false);
    quota = 1000;
    window.dispatchEvent(new Event("focus"));
    await vi.advanceTimersByTimeAsync(0);
    expect(await savedLogLength()).toBe(1);
    expect(isOutOfSpace()).toBe(false);
    addStroke();
    await vi.advanceTimersByTimeAsync(SAVE_DELAY_MS);
    expect(await savedLogLength()).toBe(2);
  });

  it("guarda en qué momento está el video al pararlo o saltar", async () => {
    const video = createFakeVideoSource();
    state().loadPhoto({
      source: null,
      preview: null,
      mimeType: null,
      fileName: "fiesta",
      file: null,
      video,
      size: { width: 640, height: 360 },
    });
    await saver.saveNow();
    video.element.currentTime = 4;
    await vi.advanceTimersByTimeAsync(SAVE_DELAY_MS);
    const saved = await readDrawing(state().documentId ?? "");
    expect(saved?.drawing.videoSeconds).toBe(4);
  });

  it("si no se puede guardar, avisa una sola vez y sigue intentándolo", async () => {
    const logError = vi.spyOn(console, "error").mockImplementation(() => {});
    failWrites(new Error("sin espacio"));
    addStroke();
    expect(await saver.saveNow()).toBe(false);
    addStroke();
    expect(await saver.saveNow()).toBe(false);
    expect(logError).toHaveBeenCalled();
    expect(toastStore.getState().toasts).toHaveLength(1);
    // Falla por otra cosa: no se dice que falte espacio.
    expect(isOutOfSpace()).toBe(false);

    failWrites(null);
    addStroke();
    await vi.advanceTimersByTimeAsync(SAVE_DELAY_MS);
    expect(await savedLogLength()).toBe(3);
    expect(await saver.saveNow()).toBe(true);
  });

  it("si lo que falta es espacio, el aviso lo dice, y dura más que uno normal", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    failWrites(new DOMException("lleno", "QuotaExceededError"));
    addStroke();
    expect(await saver.saveNow()).toBe(false);
    expect(toastStore.getState().toasts).toMatchObject([
      {
        title:
          "No hay espacio para guardar el dibujo: si recargas la página, se perderá",
        durationMs: 10_000,
      },
    ]);
    expect(isOutOfSpace()).toBe(true);

    // Al volver a la app con espacio se guarda, sin tener que cambiar nada.
    failWrites(null);
    setPageVisibility("visible");
    await vi.advanceTimersByTimeAsync(0);
    expect(await savedLogLength()).toBe(1);
    expect(isOutOfSpace()).toBe(false);
  });
});
