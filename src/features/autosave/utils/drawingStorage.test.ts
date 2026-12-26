import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  createInitialBackdrop,
  createInitialBrushState,
} from "../../../editor/model/factories";
import { resetFakeDatabase, storedKeys } from "../../../test/idbKeyval";
import {
  deleteDrawing,
  deleteRecords,
  listDrawings,
  readDrawing,
  readEntries,
  readFiles,
  writeDrawing,
  writeFile,
} from "./drawingStorage";
import { DRAWING_VERSION, type SavedDrawing } from "./savedDrawing";

vi.mock("idb-keyval", () => import("../../../test/idbKeyval"));

const drawing: SavedDrawing = {
  canvasSize: { width: 100, height: 200 },
  background: null,
  videoSeconds: 0,
  current: { log: [1], backdrop: createInitialBackdrop(), audio: null },
  past: [],
  future: [],
  brush: createInitialBrushState(),
  mode: "draw",
  selectedElementId: null,
  shownNotificationId: null,
};

const stroke = {
  whatTask: "stroke",
  id: "trazo",
  brush: "pen",
  color: { r: 0, g: 0, b: 0, a: 1 },
  size: 10,
  opacity: 1,
  seed: 1,
  hasPressure: false,
  points: [{ x: 1, y: 2, pressure: 0.5 }],
} as const;

const write = (id: string, savedAt: number) =>
  writeDrawing(id, {
    info: { version: DRAWING_VERSION, savedAt },
    drawing,
    entries: new Map([[1, { ...stroke, points: [...stroke.points] }]]),
  });

beforeEach(resetFakeDatabase);

describe("el almacén de dibujos", () => {
  it("lee lo que se escribió, y los dibujos salen del más reciente al más antiguo", async () => {
    await write("viejo", 1000);
    await write("nuevo", 2000);

    expect((await listDrawings()).map(({ id }) => id)).toEqual([
      "nuevo",
      "viejo",
    ]);
    expect(await readDrawing("viejo")).toEqual({
      info: { version: DRAWING_VERSION, savedAt: 1000 },
      drawing,
    });
    expect(await readEntries("viejo", [1, 7])).toEqual(new Map([[1, stroke]]));
    expect(await readDrawing("otro")).toBeNull();
  });

  it("borrar un dibujo no toca los demás", async () => {
    const photo = new File(["foto"], "playa.png", { type: "image/png" });
    await writeFile("a", 1, photo);
    await writeFile("b", 1, photo);
    await write("a", 1000);
    await write("b", 2000);

    await deleteDrawing("a");
    expect(await readDrawing("a")).toBeNull();
    expect(storedKeys().every(([id]) => id === "b")).toBe(true);
    expect((await readFiles("b", [1])).get(1)).toBe(photo);

    await deleteRecords("b", { entries: [1], files: [] });
    expect((await readEntries("b", [1])).size).toBe(0);
    expect((await readFiles("b", [1])).size).toBe(1);
  });
});
