import type { Context } from "konva/lib/Context";
import type { Shape } from "konva/lib/Shape";
import { describe, expect, it } from "vitest";
import { letterSpacingPx, withLetterSpacing } from "./letterSpacing";

/** Pinta con un canvas que admite `letterSpacing`, o no (Safari antiguo). */
const paint = (spacing: number, canvas: object) => {
  const calls: string[] = [];
  const context = {
    _context: canvas,
    translate: (x: number) => calls.push(`mover ${x}`),
    setAttr: (name: string, value: string) => calls.push(`${name} ${value}`),
  };
  class Text {
    letterSpacing() {
      return spacing;
    }
  }
  const text = new Text();
  const draw = () => calls.push(`dibujar con ${text.letterSpacing()}`);
  withLetterSpacing(draw)(
    context as unknown as Context,
    text as unknown as Shape
  );
  return { calls, text };
};

describe("interletrado", () => {
  it("es proporcional al tamaño de letra", () => {
    expect(letterSpacingPx({ fontSize: 80, letterSpacing: 0.25 })).toBe(20);
  });

  it("lo pone el navegador y Konva pinta la línea entera, centrada", () => {
    const { calls, text } = paint(20, { letterSpacing: "0px" });
    expect(calls).toEqual([
      "mover 10",
      "letterSpacing 20px",
      "fontKerning none",
      "dibujar con 0",
    ]);
    // Solo mientras pinta: al medir, el nodo tiene su interletrado.
    expect(text.letterSpacing()).toBe(20);
  });

  it("si el canvas no lo admite, lo pinta Konva letra por letra", () => {
    expect(paint(20, {}).calls).toEqual(["mover 10", "dibujar con 20"]);
  });
});
