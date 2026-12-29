import { describe, expect, it } from "vitest";
import { createDefaultTextStyle } from "../model/factories";
import { filteredTextReach, textBleed } from "./textBleed";

const style = () => ({ ...createDefaultTextStyle(), fontSize: 100 });

describe("textBleed", () => {
  it("es 0 sin contorno ni sombra", () => {
    expect(textBleed(style())).toBe(0);
  });

  it("toma el mayor entre el contorno y la sombra (desplazamiento + desenfoque)", () => {
    const base = style();
    expect(
      textBleed({
        ...base,
        stroke: { ...base.stroke, isEnabled: true, width: 0.1 },
        shadow: { ...base.shadow, isEnabled: true, blur: 0.2, offset: 0.1 },
      })
    ).toBeCloseTo(30);
    expect(
      textBleed({
        ...base,
        stroke: { ...base.stroke, isEnabled: true, width: 0.25 },
      })
    ).toBeCloseTo(25);
  });

  it("el filtro se suma: su luz sale también del contorno", () => {
    const base = style();
    const stroke = { ...base.stroke, isEnabled: true, width: 0.1 };
    expect(textBleed({ ...base, filter: "neon" })).toBeCloseTo(60);
    expect(textBleed({ ...base, stroke, filter: "neon" })).toBeCloseTo(70);
  });
});

describe("filteredTextReach", () => {
  it("deja sitio a los adornos de las letras aunque el filtro no se salga", () => {
    expect(filteredTextReach(style(), "scribble")).toBeCloseTo(50);
    expect(filteredTextReach(style(), "fire")).toBeCloseTo(80);
  });
});
