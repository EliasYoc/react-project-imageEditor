import { describe, expect, it } from "vitest";
import { getFilterShortcut, neighborFilter } from "./getFilterShortcut";

const press = (key: string, modifiers: { ctrlKey?: boolean } = {}) =>
  getFilterShortcut({
    key,
    ctrlKey: false,
    metaKey: false,
    altKey: false,
    ...modifiers,
  });

describe("getFilterShortcut", () => {
  it("1 a 9 y 0 eligen filtro, C compara y P pausa; el resto no hace nada", () => {
    expect(press("1")).toEqual({ type: "choose", id: "drawing" });
    expect(press("8")).toEqual({ type: "choose", id: "bubbles" });
    expect(press("9")).toEqual({ type: "choose", id: "bokeh" });
    expect(press("0")).toEqual({ type: "choose", id: "rain" });
    expect(press("C")).toEqual({ type: "compare" });
    expect(press("p")).toEqual({ type: "pause" });
    expect(press("ArrowLeft")).toEqual({ type: "step", direction: -1 });
    expect(press("x")).toBeNull();
    // Ctrl + 1 es del navegador (la primera pestaña).
    expect(press("1", { ctrlKey: true })).toBeNull();
  });

  it("las flechas recorren los filtros y dan la vuelta", () => {
    expect(neighborFilter("drawing", 1)).toBe("pencil");
    expect(neighborFilter("drawing", -1)).toBe("clouds");
    expect(neighborFilter("rain", 1)).toBe("clouds");
    expect(neighborFilter("clouds", 1)).toBe("drawing");
  });
});
