import { describe, expect, it } from "vitest";
import { createDefaultTextStyle } from "../model/factories";
import { textBleed } from "./textBleed";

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
});
