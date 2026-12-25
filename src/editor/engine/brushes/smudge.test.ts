import { describe, expect, it } from "vitest";
import type { StrokePoint } from "../../model/types";
import type { BrushStroke } from "./brushStroke";
import { createDabState, planDabs } from "./dabEngine";
import { BRUSH_PRESETS, type DabPreset } from "./presets";
import {
  smudgeBox,
  smudgeBoxSide,
  smudgeStrength,
  softeningSides,
} from "./smudge";
import { tipDrawScale } from "./tips";

/** Un mezclador de prueba: el Desenfoque con el efecto de mezclar. */
const mixer: DabPreset = {
  ...(BRUSH_PRESETS.blur as DabPreset),
  effect: "smudge",
  smudge: { pickup: 0.3, softness: 0.2 },
  sizePressure: { min: 0.6, max: 1 },
  opacityPressure: { min: 0.3, max: 1 },
  jitter: { size: 0.25, angle: 0, scatter: 0, opacity: 0 },
};

const stroke = (
  points: StrokePoint[],
  extra: Partial<BrushStroke> = {}
): BrushStroke => ({
  brush: "blur",
  color: { r: 0, g: 0, b: 0, a: 1 },
  size: 40,
  opacity: 1,
  seed: 7,
  hasPressure: false,
  points,
  ...extra,
});

describe("mezclador: el recuadro de cada sello", () => {
  it("contiene entero el sello más grande del trazo, caiga donde caiga y a cualquier escala", () => {
    for (const scale of [1, 1.5, 2.5]) {
      const side = smudgeBoxSide({ size: 40 }, mixer, scale);
      // Tamaño × presión máxima × la variación más grande.
      const biggest = 40 * 1 * 1.25 * scale;
      for (const x of [10, 10.25, 10.5, 10.75]) {
        const transform = { a: scale, d: scale, e: 3, f: -2 };
        const box = smudgeBox({ x, y: x * 2 }, transform, side);
        expect(Number.isInteger(box.x) && Number.isInteger(box.y)).toBe(true);
        expect(box.x).toBeLessThanOrEqual(box.centerX - biggest / 2);
        expect(box.x + side).toBeGreaterThanOrEqual(box.centerX + biggest / 2);
        expect(box.y).toBeLessThanOrEqual(box.centerY - biggest / 2);
        expect(box.y + side).toBeGreaterThanOrEqual(box.centerY + biggest / 2);
      }
    }
  });

  it("con la gota de la Acuarela, contiene la punta ampliada, que mide más que el sello", () => {
    const blender = BRUSH_PRESETS.wetBlender as DabPreset;
    const drawn = 40 * tipDrawScale(blender.tip);
    expect(drawn).toBeGreaterThan(40);
    expect(smudgeBoxSide({ size: 40 }, blender, 1)).toBeGreaterThanOrEqual(
      Math.ceil(drawn) + 2
    );
  });

  it("su centro es el del sello, en píxeles del destino", () => {
    const box = smudgeBox({ x: 10, y: 20 }, { a: 2, d: 2, e: 5, f: 1 }, 30);
    expect(box).toMatchObject({ centerX: 25, centerY: 41, x: 10, y: 26 });
  });
});

describe("mezclador: la fuerza", () => {
  const line = (pressure: number) => [
    { x: 0, y: 0, pressure },
    { x: 100, y: 0, pressure },
  ];
  const strengths = (s: BrushStroke) =>
    planDabs(s, mixer, createDabState(s), s.points, true).map((dab) =>
      smudgeStrength(dab, s)
    );

  it("con el dedo o el ratón es la opacidad del pincel, en todo el trazo", () => {
    const values = strengths(stroke(line(0.5), { opacity: 0.6 }));
    for (const value of values) expect(value).toBeCloseTo(0.6);
  });

  it("con lápiz, apretar más mezcla más", () => {
    const soft = strengths(stroke(line(0.1), { hasPressure: true }));
    const hard = strengths(stroke(line(0.9), { hasPressure: true }));
    expect(Math.max(...soft)).toBeLessThan(Math.min(...hard));
  });
});

describe("mezclador: el difuminado", () => {
  it("reduce a la mitad cada vez, hasta un lado de 1 / softness", () => {
    expect(softeningSides(62, 0.2)).toEqual([31, 16, 8, 5]);
    expect(softeningSides(127, 0.1)).toEqual([64, 32, 16, 10]);
  });

  it("sin difuminado, o si el recuadro ya es pequeño, no reduce nada", () => {
    expect(softeningSides(62, 0)).toEqual([]);
    expect(softeningSides(4, 0.2)).toEqual([]);
  });
});
