import { describe, expect, it } from "vitest";
import { createDefaultTextStyle } from "../model/factories";
import { editorPaintMargin, editorPaintPixelRatio } from "./textEditorPaint";

describe("editorPaintMargin", () => {
  const style = { ...createDefaultTextStyle(), fontSize: 100 };

  it("sin contorno ni sombra, deja sitio a lo que se salen las letras", () => {
    expect(editorPaintMargin(style)).toBeCloseTo(50);
  });

  it("suma lo que se salen el contorno y la sombra", () => {
    expect(
      editorPaintMargin({
        ...style,
        shadow: { ...style.shadow, isEnabled: true, offset: 0.1, blur: 0.2 },
      })
    ).toBeCloseTo(80);
  });
});

describe("editorPaintPixelRatio", () => {
  it("tantos píxeles como se ven en pantalla", () => {
    expect(editorPaintPixelRatio({ width: 400, height: 100 }, 0.5, 2)).toBe(1);
    // El editor agranda un texto pequeño: el dibujo no se ve borroso.
    expect(editorPaintPixelRatio({ width: 400, height: 100 }, 3, 2)).toBe(6);
  });

  it("un dibujo enorme no pasa de 16 millones de píxeles", () => {
    const size = { width: 2000, height: 20000 };
    const ratio = editorPaintPixelRatio(size, 1, 2);
    expect(ratio).toBeLessThan(2);
    expect(size.width * ratio * (size.height * ratio)).toBeCloseTo(16_000_000);
  });

  it("sin tamaño todavía, no se limita", () => {
    expect(editorPaintPixelRatio({ width: 0, height: 0 }, 1, 2)).toBe(2);
  });
});
