import type { Shape } from "konva/lib/Shape";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { paintWithRaster, pixelBounds } from "./stickerRaster";

const { copyContext } = vi.hoisted(() => ({
  copyContext: { setTransform: vi.fn() },
}));
vi.mock("../../../lib/canvas", () => ({
  createCanvas: (size: object) => ({ ...size }),
  // jsdom no tiene canvas 2D.
  get2dContext: () => copyContext,
}));

const LAYER_CANVAS = { width: 1000, height: 1000 };
const BOX = { width: 200, height: 100 };

/** Un sticker en su capa, y cómo repintarlo con una escala y una posición. */
const setUp = () => {
  const batchDraw = vi.fn();
  const layer = { getNativeCanvasElement: () => LAYER_CANVAS, batchDraw };
  const shape = { getLayer: () => layer } as unknown as Shape;
  const draw = vi.fn();
  const ctx = {
    canvas: LAYER_CANVAS as unknown,
    save: vi.fn(),
    restore: vi.fn(),
    setTransform: vi.fn(),
    transform: vi.fn(),
    drawImage: vi.fn(),
    getTransform: vi.fn(),
  };
  const paint = ({
    scale = 1,
    x = 0,
    y = 0,
    key = "26",
    bleed = undefined as number | undefined,
  } = {}) => {
    ctx.getTransform.mockReturnValue({ a: scale, b: 0, c: 0, d: scale, e: x, f: y }); // prettier-ignore
    paintWithRaster(ctx as unknown as CanvasRenderingContext2D, shape, {
      key: [key],
      box: BOX,
      bleed,
      draw,
    });
  };
  return { ctx, draw, batchDraw, paint };
};

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

describe("paintWithRaster", () => {
  it("al moverse solo copia el dibujo, en píxeles enteros; con otro contenido lo vuelve a pintar", () => {
    const { ctx, draw, paint } = setUp();
    paint({ x: 10 });
    paint({ x: 20.4, y: 7.6 });
    paint({ x: 31 });
    expect(draw).toHaveBeenCalledTimes(1);
    expect(ctx.setTransform).toHaveBeenNthCalledWith(2, 1, 0, 0, 1, 20, 8);
    expect(ctx.drawImage).toHaveBeenCalledTimes(3);
    paint({ x: 31, key: "27" });
    expect(draw).toHaveBeenCalledTimes(2);
  });

  it("al cambiar de tamaño estira la copia y, al parar, repinta la capa y sale nítido", () => {
    const { ctx, draw, batchDraw, paint } = setUp();
    paint();
    paint({ scale: 1.1 });
    paint({ scale: 1.2 });
    expect(draw).toHaveBeenCalledTimes(1);
    expect(ctx.transform).toHaveBeenCalledTimes(2);
    vi.runAllTimers();
    expect(batchDraw).toHaveBeenCalledTimes(1);
    paint({ scale: 1.2 });
    expect(draw).toHaveBeenCalledTimes(2);
    // Demasiado estirada se vería borrosa: pinta otra sin esperar.
    paint({ scale: 2 });
    expect(draw).toHaveBeenCalledTimes(3);
  });

  it("pinta sin copia si ocuparía más que el lienzo o si se dibuja en otro canvas", () => {
    const { ctx, draw, paint } = setUp();
    paint({ scale: 20 });
    expect(ctx.drawImage).not.toHaveBeenCalled();
    ctx.canvas = { width: 120, height: 120 };
    paint();
    expect(ctx.drawImage).not.toHaveBeenCalled();
    expect(draw).toHaveBeenCalledTimes(2);
    expect(draw).toHaveBeenLastCalledWith(ctx);
  });
});

describe("el margen de la copia", () => {
  it("es el que pide el sticker: una sombra grande no sale cortada", () => {
    const { ctx, paint } = setUp();
    paint({ bleed: 24 });
    expect(ctx.drawImage).toHaveBeenCalledWith(
      expect.objectContaining({ width: 248, height: 148 }),
      -24,
      -24
    );
  });
});

describe("pixelBounds", () => {
  it("la caja girada 90°, con el margen que pide el sticker, en píxeles enteros", () => {
    expect(pixelBounds({ a: 0, b: 2, c: -2, d: 0 }, BOX, 6)).toEqual({
      left: -212,
      top: -12,
      width: 224,
      height: 424,
    });
  });
});
