import { afterEach, describe, expect, it, vi } from "vitest";
import { canPaintGooey } from "./gooeyWebGl";

afterEach(() => vi.restoreAllMocks());

describe("canPaintGooey", () => {
  it("sin WebGL 2 (jsdom) no lo vuelve a intentar en cada llamada", () => {
    const createElement = vi.spyOn(document, "createElement");
    expect(canPaintGooey()).toBe(false);
    expect(canPaintGooey()).toBe(false);
    const canvases = createElement.mock.calls.filter(
      ([tagName]) => tagName === "canvas"
    );
    expect(canvases).toHaveLength(1);
  });
});
