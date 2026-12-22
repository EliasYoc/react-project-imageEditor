import type { Group } from "konva/lib/Group";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Point } from "../model/types";
import { editorStore } from "../store/editorStore";
import { createBrushCursor } from "./brushCursor";
import { viewStore } from "./viewStore";

describe("el círculo del tamaño del pincel", () => {
  const shown = { isVisible: false, position: { x: 0, y: 0 }, radius: 0 };
  /** Konva no puede crear nodos en jsdom: aquí, lo que usa el módulo. */
  const group = {
    visible: (isVisible = shown.isVisible) => (shown.isVisible = isVisible),
    position: (position: Point) => (shown.position = position),
    getChildren: () => [
      { radius: (radius: number) => (shown.radius = radius) },
    ],
    getLayer: () => null,
  } as unknown as Group;

  let cursor: ReturnType<typeof createBrushCursor>;
  const setSize = (size: number) => editorStore.getState().setBrushSize(size);

  beforeEach(() => {
    vi.useFakeTimers();
    shown.isVisible = false;
    editorStore.setState({ canvasSize: { width: 1000, height: 1000 } });
    editorStore.getState().setBrushPreset("marker");
    setSize(40);
    viewStore.getState().setStageSize({ width: 500, height: 500 });
    viewStore.getState().fitToScreen();
    cursor = createBrushCursor({ current: group });
  });

  afterEach(() => {
    cursor.stop();
    vi.useRealTimers();
  });

  it("sigue al puntero y, sin moverlo, cambia ahí con el tamaño, el pincel y el zoom", () => {
    const { scale } = viewStore.getState().view;
    cursor.follow({ x: 30, y: 60 });
    expect(shown.radius).toBeCloseTo(20 * scale);

    setSize(80);
    expect(shown.radius).toBeCloseTo(40 * scale);
    viewStore.getState().zoomBy(2);
    expect(shown.radius).toBeCloseTo(80 * scale);
    editorStore.getState().setBrushPreset("airbrush");
    expect(shown.radius).toBeCloseTo(120 * scale);

    vi.advanceTimersByTime(5000);
    expect(shown).toMatchObject({
      isVisible: true,
      position: { x: 30, y: 60 },
    });
  });

  it("sin puntero, sale en el centro al cambiar el tamaño, hasta un momento después de soltar", () => {
    window.dispatchEvent(new Event("pointerdown"));
    setSize(80);
    expect(shown).toMatchObject({
      isVisible: true,
      position: { x: 250, y: 250 },
    });
    vi.advanceTimersByTime(5000);
    expect(shown.isVisible).toBe(true);

    window.dispatchEvent(new Event("pointerup"));
    expect(shown.isVisible).toBe(true);
    vi.advanceTimersByTime(1000);
    expect(shown.isVisible).toBe(false);
  });

  it("elegir otro pincel no lo enseña, aunque mida otra cosa", () => {
    editorStore.getState().setBrushPreset("airbrush");
    expect(shown.isVisible).toBe(false);
  });
});
