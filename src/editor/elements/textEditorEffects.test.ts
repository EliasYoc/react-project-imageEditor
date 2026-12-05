import { describe, expect, it } from "vitest";
import { GRADIENT_PRESETS } from "../engine/fill/presets";
import { textEditorEffects } from "./textEditorEffects";

const BLACK = { r: 0, g: 0, b: 0, a: 0.5 };
const WHITE = { r: 255, g: 255, b: 255, a: 1 };

const style = {
  fontSize: 100,
  stroke: { isEnabled: true, color: WHITE, width: 0.05 },
  shadow: { isEnabled: true, color: BLACK, blur: 0.1, offset: 0.04 },
  gradient: null,
};

describe("textEditorEffects", () => {
  it("contorno por fuera (el doble, tapado por el relleno) y sombra, en proporción al tamaño", () => {
    expect(textEditorEffects(style)).toEqual({
      WebkitTextStroke: "10px rgba(255, 255, 255, 1)",
      paintOrder: "stroke fill",
      textShadow: "4px 4px 10px rgba(0, 0, 0, 0.5)",
    });
  });

  it("sin contorno ni sombra, nada", () => {
    expect(
      textEditorEffects({
        ...style,
        stroke: { ...style.stroke, isEnabled: false },
        shadow: { ...style.shadow, isEnabled: false },
      })
    ).toEqual({});
  });

  it("con degradado, nada: taparían la letra, que es el fondo recortado", () => {
    expect(
      textEditorEffects({ ...style, gradient: GRADIENT_PRESETS[0].gradient })
    ).toEqual({});
  });
});
