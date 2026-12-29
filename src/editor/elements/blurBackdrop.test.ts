import { beforeEach, describe, expect, it, vi } from "vitest";
import { blurCells } from "../engine/blur/blurCells";
import { createBlurBackdrop } from "./blurBackdrop";

// jsdom no pinta: se cuenta cuántas veces se desenfoca.
vi.mock("../engine/blur/blurCells", () => ({ blurCells: vi.fn() }));

const SIZE = { width: 1000, height: 1000 };
const BOX = { x: 100, y: 100, width: 300, height: 100 };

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

  it("cada intensidad tiene la suya, sin acumularlas al arrastrar el slider", () => {
    const backdrop = createBlurBackdrop(SIZE, vi.fn());
    const first = backdrop.whole(0.1);
    for (const amount of [0.2, 0.3, 0.4, 0.5]) backdrop.whole(amount);
    expect(blurCount()).toBe(5);
    // La última sigue guardada; la primera se soltó.
    backdrop.whole(0.5);
    expect(blurCount()).toBe(5);
    expect(backdrop.whole(0.1)).not.toBe(first);
  });

  it("suelta una copia que nadie usa entre dos cambios", () => {
    const backdrop = createBlurBackdrop(SIZE, vi.fn());
    const unused = backdrop.whole(0.1);
    backdrop.invalidate();
    backdrop.invalidate();
    expect(backdrop.whole(0.1)).not.toBe(unused);
  });

  it("con elementos debajo, los pinta encima del fondo antes de desenfocar", () => {
    const order: string[] = [];
    const backdrop = createBlurBackdrop(SIZE, () => order.push("fondo"));
    backdrop.around(BOX, 0.4, () => order.push("elementos"));
    const [{ draw }] = vi.mocked(blurCells).mock.calls[0];
    draw({} as CanvasRenderingContext2D);
    expect(order).toEqual(["fondo", "elementos"]);
  });

  it("fuera del documento no hay nada que desenfocar", () => {
    const backdrop = createBlurBackdrop(SIZE, vi.fn());
    expect(backdrop.around({ ...BOX, x: 5000 }, 0.4, vi.fn())).toBeNull();
    expect(blurCount()).toBe(0);
  });
});
