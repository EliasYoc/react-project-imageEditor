import { describe, expect, it } from "vitest";
import { COLOR_PRESETS } from "../engine/fill/presets";
import { contrastRatio, relativeLuminance } from "../model/color";
import type { Rgba } from "../model/types";
import { partnerColor } from "./partnerColor";

const rgba = (r: number, g: number, b: number, a = 1): Rgba => ({ r, g, b, a });
const WHITE = rgba(255, 255, 255);
const BLACK = rgba(0, 0, 0);

const contrast = (one: Rgba, other: Rgba) =>
  contrastRatio(relativeLuminance(one), relativeLuminance(other));
const isLight = (color: Rgba) => relativeLuminance(color) > 0.7;

describe("partnerColor", () => {
  it("el blanco y el negro hacen pareja entre sí, y un gris con el que más contrasta", () => {
    expect(partnerColor(WHITE)).toEqual(BLACK);
    expect(partnerColor(BLACK)).toEqual(WHITE);
    expect(partnerColor(rgba(244, 244, 244))).toEqual(BLACK);
    expect(partnerColor(rgba(60, 60, 60))).toEqual(WHITE);
  });

  it.each([
    ["rojo", rgba(255, 59, 96)],
    ["azul", rgba(0, 122, 255)],
    ["morado", rgba(175, 82, 222)],
    ["azul marino", rgba(20, 40, 110)],
  ])("%s: su pastel", (_name, color) => {
    expect(isLight(partnerColor(color))).toBe(true);
  });

  it.each([
    ["amarillo", rgba(255, 204, 0)],
    ["verde", rgba(52, 199, 89)],
    ["naranja", rgba(255, 132, 0)],
    ["rosa", rgba(255, 150, 190)],
  ])("%s: un tono oscuro, porque el pastel no se lee", (_name, color) => {
    expect(isLight(partnerColor(color))).toBe(false);
  });

  it("se lee con todos los colores, y es opaco aunque el principal no lo sea", () => {
    const colors = [...COLOR_PRESETS];
    for (const r of [0, 85, 170, 255]) {
      for (const g of [0, 85, 170, 255]) {
        for (const b of [0, 85, 170, 255]) colors.push(rgba(r, g, b, 0.5));
      }
    }
    for (const color of colors) {
      const partner = partnerColor(color);
      expect(contrast(color, partner)).toBeGreaterThanOrEqual(2.5);
      expect(partner.a).toBe(1);
    }
  });
});
