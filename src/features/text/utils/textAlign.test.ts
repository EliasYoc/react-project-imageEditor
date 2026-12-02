import { describe, expect, it } from "vitest";
import { createDefaultTextStyle } from "../../../editor/model/factories";
import { NORMAL_WEIGHT, BOLD_WEIGHT, toggledFontWeight } from "./fontWeight";
import { nextTextAlign } from "./textAlign";

describe("nextTextAlign", () => {
  it("recorre centrado, izquierda y derecha, y vuelve al centro", () => {
    expect(nextTextAlign("center")).toBe("left");
    expect(nextTextAlign("left")).toBe("right");
    expect(nextTextAlign("right")).toBe("center");
  });

  it("un texto nuevo empieza centrado", () => {
    expect(createDefaultTextStyle().align).toBe("center");
  });
});

describe("toggledFontWeight", () => {
  it("alterna entre normal y negrita", () => {
    expect(toggledFontWeight({ fontWeight: NORMAL_WEIGHT })).toBe(BOLD_WEIGHT);
    expect(toggledFontWeight({ fontWeight: BOLD_WEIGHT })).toBe(NORMAL_WEIGHT);
  });

  it("cualquier grosor de 700 en adelante cuenta como negrita", () => {
    expect(toggledFontWeight({ fontWeight: 700 })).toBe(NORMAL_WEIGHT);
    expect(toggledFontWeight({ fontWeight: 600 })).toBe(BOLD_WEIGHT);
  });
});
