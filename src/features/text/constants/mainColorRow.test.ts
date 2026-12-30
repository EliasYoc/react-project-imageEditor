import { describe, expect, it } from "vitest";
import { COLOR_PRESETS } from "../../../editor/engine/fill/presets";
import { MAIN_COLORS } from "./mainColorRow";

describe("MAIN_COLORS", () => {
  it("lleva los colores rápidos del selector, y ninguno se repite", () => {
    const colors = MAIN_COLORS.map(({ color }) => color);
    expect(colors).toEqual(expect.arrayContaining([...COLOR_PRESETS]));
    expect(new Set(colors.map((color) => JSON.stringify(color))).size).toBe(16);
  });
});
