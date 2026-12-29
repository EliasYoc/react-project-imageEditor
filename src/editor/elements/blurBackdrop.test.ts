import { beforeEach, describe, expect, it, vi } from "vitest";
import { blurCells } from "../engine/blur/blurCells";
import { createBlurBackdrop } from "./blurBackdrop";

const context = vi.hoisted(
  () =>
    ({
      scale: () => {},
      drawImage: () => {},
    }) as unknown as CanvasRenderingContext2D
);

// jsdom no pinta: se cuenta cuántas veces se desenfoca, y de dónde sale.
vi.mock("../engine/blur/blurCells", () => ({
  blurCells: vi.fn(({ draw }: { draw: (ctx: unknown) => void }) =>
    draw(context)
  ),
  cleanContext: () => context,
}));

const SIZE = { width: 1000, height: 1000 };
const BOX = { x: 100, y: 100, width: 300, height: 100 };
const AMOUNTS = [0.1, 0.25, 0.4, 0.55, 0.7, 0.85, 1];

const blurCount = () => vi.mocked(blurCells).mock.calls.length;

beforeEach(() => {
  vi.mocked(blurCells).mockClear();
});

describe("createBlurBackdrop", () => {
  it("varias cajas con la misma intensidad comparten una copia hasta que cambia lo de debajo", () => {
    const backdrop = createBlurBackdrop(SIZE, vi.fn());
    const area = backdrop.whole(0.4);
    expect(backdrop.whole(0.4)).toBe(area);
    expect(blurCount()).toBe(1);

    backdrop.invalidate();
    backdrop.whole(0.4);
    backdrop.whole(0.4);
    expect(blurCount()).toBe(2);
  });

  it("con muchas intensidades, repintar los elementos no rehace ninguna copia", () => {
    const backdrop = createBlurBackdrop(SIZE, vi.fn());
    for (let frame = 0; frame < 3; frame++) {
      for (const amount of AMOUNTS) backdrop.whole(amount);
      backdrop.releaseUnused();
    }
    expect(blurCount()).toBe(AMOUNTS.length);
  });

  it("al cambiar lo de debajo, se pinta una sola vez para todas las intensidades", () => {
    const drawBelow = vi.fn();
    const backdrop = createBlurBackdrop(SIZE, drawBelow);
    for (const amount of AMOUNTS) backdrop.whole(amount);
    expect(drawBelow).toHaveBeenCalledTimes(1);

    backdrop.invalidate();
    for (const amount of AMOUNTS) backdrop.whole(amount);
    expect(drawBelow).toHaveBeenCalledTimes(2);
  });

  it("suelta la copia de una intensidad que ya no usa nadie", () => {
    const backdrop = createBlurBackdrop(SIZE, vi.fn());
    const unused = backdrop.whole(0.1);
    backdrop.releaseUnused();
    backdrop.whole(0.4);
    backdrop.releaseUnused();
    expect(backdrop.whole(0.1)).not.toBe(unused);
  });

  it("con elementos debajo, los pinta encima del fondo antes de desenfocar", () => {
    const order: string[] = [];
    const backdrop = createBlurBackdrop(SIZE, () => order.push("fondo"));
    backdrop.around(BOX, 0.4, () => order.push("elementos"));
    expect(order).toEqual(["fondo", "elementos"]);
  });

  it("fuera del documento no hay nada que desenfocar", () => {
    const backdrop = createBlurBackdrop(SIZE, vi.fn());
    expect(backdrop.around({ ...BOX, x: 5000 }, 0.4, vi.fn())).toBeNull();
    expect(blurCount()).toBe(0);
  });
});
