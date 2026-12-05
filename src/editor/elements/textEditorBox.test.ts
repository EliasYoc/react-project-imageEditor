import { describe, expect, it } from "vitest";
import type { Point, Size } from "../model/types";
import { editedTextPosition, textEditingScale } from "./textEditorBox";

describe("textEditingScale", () => {
  it("un texto del tamaño por defecto se edita con la escala de la vista", () => {
    expect(textEditingScale(80, 80, 0.5)).toBe(0.5);
  });

  it("un texto más grande o más pequeño se edita al tamaño por defecto", () => {
    // 320 px × 0,125 = 40 px en pantalla, lo mismo que 80 px × 0,5.
    expect(textEditingScale(320, 80, 0.5)).toBe(0.125);
    expect(textEditingScale(20, 80, 0.5)).toBe(2);
  });
});

describe("editedTextPosition", () => {
  /** Centro de la caja en el documento: gira y escala alrededor de (x, y). */
  const boxCenter = (
    { x, y, rotation, scale }: Point & { rotation: number; scale: number },
    size: Size
  ): Point => {
    const angle = (rotation * Math.PI) / 180;
    const halfWidth = (size.width / 2) * scale;
    const halfHeight = (size.height / 2) * scale;
    return {
      x: x + halfWidth * Math.cos(angle) - halfHeight * Math.sin(angle),
      y: y + halfWidth * Math.sin(angle) + halfHeight * Math.cos(angle),
    };
  };

  it("un texto más largo crece hacia los dos lados: su centro no se mueve", () => {
    const text = { x: 800, y: 400, rotation: 0, scale: 1 };
    const position = editedTextPosition(
      text,
      { width: 200, height: 100 },
      { width: 600, height: 300 }
    );
    expect(position).toEqual({ x: 600, y: 300 });
  });

  it("girado y escalado, el centro tampoco se mueve (al alargarlo y al acortarlo)", () => {
    const text = { x: 500, y: 300, rotation: 30, scale: 2 };
    const before = { width: 200, height: 100 };
    for (const after of [
      { width: 640, height: 180 },
      { width: 90, height: 60 },
    ]) {
      const position = editedTextPosition(text, before, after);
      const center = boxCenter({ ...text, ...position }, after);
      const centerBefore = boxCenter(text, before);
      expect(center.x).toBeCloseTo(centerBefore.x);
      expect(center.y).toBeCloseTo(centerBefore.y);
    }
  });

  it("si el tamaño no cambia, no se mueve", () => {
    const text = { x: 120, y: 80, rotation: -45, scale: 0.5 };
    const size = { width: 300, height: 90 };
    const position = editedTextPosition(text, size, size);
    expect(position.x).toBeCloseTo(120);
    expect(position.y).toBeCloseTo(80);
  });
});
