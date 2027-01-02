import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  openThumbnails,
  type ThumbnailReader,
  type ThumbnailSlot,
} from "./readThumbnails";
import { MAX_THUMBNAILS, createThumbnailLoader } from "./thumbnailLoader";

vi.mock("./readThumbnails", () => ({ openThumbnails: vi.fn() }));

const SIZE = { width: 76, height: 96 };
/** Los tramos de 1 s que empiezan en esos segundos. */
const slotsAt = (...seconds: number[]): ThumbnailSlot[] =>
  seconds.map((start) => ({ start, end: start + 1 }));
const range = (from: number, to: number) =>
  slotsAt(...Array.from({ length: to - from }, (_, index) => from + index));

let file: File;
/** Los segundos de cada lectura que se pidió. */
let reads: number[][];
/** Los tramos que no tienen ningún fotograma. */
let withoutFrames: number[];
/** Se llama antes de dar cada miniatura. */
let beforeEachImage: (second: number) => void;
const close = vi.fn();

const reader: ThumbnailReader = {
  read: async function* (slots) {
    reads.push(slots.map(({ start }) => start));
    for (const slot of slots) {
      await Promise.resolve();
      beforeEachImage(slot.start);
      if (withoutFrames.includes(slot.start)) continue;
      yield { slot, image: document.createElement("canvas") };
    }
  },
  close,
};

beforeEach(() => {
  file = new File([], "video.mp4");
  reads = [];
  withoutFrames = [];
  beforeEachImage = () => {};
  close.mockClear();
  vi.mocked(openThumbnails).mockReset().mockResolvedValue(reader);
});

describe("createThumbnailLoader", () => {
  it("lee los tramos que se ven, y después solo los que falten", async () => {
    const onLoad = vi.fn();
    const loader = createThumbnailLoader(file, SIZE, onLoad);
    loader.show(range(0, 3));
    await vi.waitFor(() => expect(onLoad).toHaveBeenCalledTimes(3));
    loader.show(range(1, 5));
    await vi.waitFor(() => expect(onLoad).toHaveBeenCalledTimes(5));
    expect(reads).toEqual([
      [0, 1, 2],
      [3, 4],
    ]);
    // El archivo se abre una sola vez.
    expect(openThumbnails).toHaveBeenCalledTimes(1);
  });

  it("al volver a la sección, las del mismo video ya están", async () => {
    const before = createThumbnailLoader(file, SIZE, () => {});
    before.show(range(0, 2));
    await vi.waitFor(() => expect(before.get(slotsAt(1)[0])).toBeDefined());
    before.stop();
    await vi.waitFor(() => expect(close).toHaveBeenCalledTimes(1));

    const after = createThumbnailLoader(file, SIZE, () => {});
    after.show(range(0, 2));
    expect(after.get(slotsAt(0)[0])).toBe(before.get(slotsAt(0)[0]));
    expect(openThumbnails).toHaveBeenCalledTimes(1);
  });

  it("si se pasa a otra parte del video, deja de leer la de antes", async () => {
    const loader = createThumbnailLoader(file, SIZE, () => {});
    beforeEachImage = (second) => {
      if (second === 1) loader.show(range(50, 52));
    };
    loader.show(range(0, 10));
    await vi.waitFor(() => expect(loader.get(slotsAt(51)[0])).toBeDefined());
    expect(loader.get(slotsAt(1)[0])).toBeDefined();
    expect(loader.get(slotsAt(2)[0])).toBeUndefined();
    expect(reads.at(-1)).toEqual([50, 51]);
  });

  it("no vuelve a pedir un tramo sin fotogramas", async () => {
    withoutFrames = [1];
    const loader = createThumbnailLoader(file, SIZE, () => {});
    loader.show(range(0, 3));
    await vi.waitFor(() => expect(loader.get(slotsAt(2)[0])).toBeDefined());
    loader.show(range(0, 4));
    await vi.waitFor(() => expect(loader.get(slotsAt(3)[0])).toBeDefined());
    expect(reads).toEqual([[0, 1, 2], [3]]);
  });

  it("guarda un máximo: suelta las que hace más que no se ven", async () => {
    const loader = createThumbnailLoader(file, SIZE, () => {});
    const isLoaded = (second: number) =>
      loader.get(slotsAt(second)[0]) !== undefined;
    loader.show(range(0, MAX_THUMBNAILS));
    await vi.waitFor(() => expect(isLoaded(MAX_THUMBNAILS - 1)).toBe(true));
    // El 0 se vuelve a ver: el más viejo es el 1.
    loader.show(slotsAt(0, 1000, 1001));
    await vi.waitFor(() => expect(isLoaded(1001)).toBe(true));
    expect([0, 1, 2, 3].map(isLoaded)).toEqual([true, false, false, true]);
  });

  it("si no se pueden leer, lo intenta una sola vez", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(openThumbnails).mockRejectedValue(new Error("no se abre"));
    const loader = createThumbnailLoader(file, SIZE, () => {});
    loader.show(range(0, 2));
    await vi.waitFor(() => expect(console.error).toHaveBeenCalled());
    loader.show(range(2, 4));
    await Promise.resolve();
    expect(openThumbnails).toHaveBeenCalledTimes(1);
    vi.restoreAllMocks();
  });
});
