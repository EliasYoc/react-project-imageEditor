import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createStroke } from "../../../editor/model/factories";
import { enteringTextCount } from "../../../editor/stage/textEntranceClock";
import { createEditorStore } from "../../../editor/store/editorStore";
import { resetFakeDatabase } from "../../../test/idbKeyval";
import { readThumbnail } from "./drawingStorage";
import { createThumbnailSaver, THUMBNAIL_INTERVAL_MS } from "./thumbnailSaver";

vi.mock("idb-keyval", () => import("../../../test/idbKeyval"));

const drawDocumentSnapshot = vi.hoisted(() => vi.fn());
vi.mock("../../../editor/stage/documentSnapshot", () => ({
  drawDocumentSnapshot,
}));

vi.mock("../../../editor/stage/textEntranceClock", () => ({
  enteringTextCount: vi.fn(() => 0),
}));

const press = () =>
  document.body.dispatchEvent(new Event("pointerdown", { bubbles: true }));
const release = () => window.dispatchEvent(new Event("pointerup"));

let store: ReturnType<typeof createEditorStore>;
let thumbnail: ReturnType<typeof createThumbnailSaver>;
let stop: () => void;

beforeEach(() => {
  vi.useFakeTimers();
  resetFakeDatabase();
  drawDocumentSnapshot.mockReset().mockReturnValue({
    toDataURL: () => "data:image/webp;base64,x",
  });
  store = createEditorStore();
  store.getState().newDocument({ width: 100, height: 100 });
  store.getState().addStroke(
    createStroke({
      brush: "pen",
      settings: { size: 10, opacity: 1, stabilizer: 0 },
      color: { r: 0, g: 0, b: 0, a: 1 },
    })
  );
  thumbnail = createThumbnailSaver(store.getState);
  stop = thumbnail.start();
  thumbnail.markOutdated();
});

afterEach(() => {
  stop();
  vi.useRealTimers();
});

describe("la miniatura del dibujo", () => {
  it("se hace como mucho cada pocos segundos, y nunca mientras se aprieta la pantalla", async () => {
    thumbnail.schedule();
    await vi.advanceTimersByTimeAsync(0);
    expect(drawDocumentSnapshot).toHaveBeenCalledTimes(1);
    expect(await readThumbnail(store.getState().documentId ?? "")).toBe(
      "data:image/webp;base64,x"
    );

    thumbnail.markOutdated();
    thumbnail.schedule();
    await vi.advanceTimersByTimeAsync(THUMBNAIL_INTERVAL_MS - 1);
    expect(drawDocumentSnapshot).toHaveBeenCalledTimes(1);
    press();
    await vi.advanceTimersByTimeAsync(THUMBNAIL_INTERVAL_MS);
    expect(drawDocumentSnapshot).toHaveBeenCalledTimes(1);
    release();
    await vi.advanceTimersByTimeAsync(THUMBNAIL_INTERVAL_MS);
    expect(drawDocumentSnapshot).toHaveBeenCalledTimes(2);
  });

  it("espera a que termine de entrar un texto con animación", async () => {
    vi.mocked(enteringTextCount).mockReturnValue(1);
    thumbnail.schedule();
    await vi.advanceTimersByTimeAsync(2000);
    expect(drawDocumentSnapshot).not.toHaveBeenCalled();
    vi.mocked(enteringTextCount).mockReturnValue(0);
    await vi.advanceTimersByTimeAsync(500);
    expect(drawDocumentSnapshot).toHaveBeenCalledTimes(1);
  });

  it("en el inicio, con el lienzo oculto, no se vuelve a hacer", async () => {
    store.getState().setMode("home");
    thumbnail.schedule();
    await vi.advanceTimersByTimeAsync(THUMBNAIL_INTERVAL_MS);
    thumbnail.saveIfEditing();
    expect(drawDocumentSnapshot).not.toHaveBeenCalled();
  });
});
