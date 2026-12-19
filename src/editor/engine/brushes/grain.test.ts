import { describe, expect, it } from "vitest";
import type { StrokePoint } from "../../model/types";
import type { BrushStroke } from "./brushStroke";
import { createDabState, planDabs, type Dab } from "./dabEngine";
import { createCoverageTable } from "./grainCoverage";
import {
  TILE_SIZE,
  createFalloff,
  stampInTile,
  toDeviceDabs,
} from "./grainStamp";
import { getPaperGrain } from "./paperGrain";
import { BRUSH_PRESETS, type GrainPreset } from "./presets";

const graphite = BRUSH_PRESETS.graphite as GrainPreset;

describe("getPaperGrain (papel)", () => {
  it("está ecualizado: cada cuarto de las alturas ocupa un cuarto del papel", () => {
    const paper = getPaperGrain();
    expect(paper).toHaveLength(256 * 256);
    const quarters = [0, 0, 0, 0];
    for (const height of paper) quarters[height >> 6]++;
    for (const count of quarters) {
      expect(count / paper.length).toBeCloseTo(0.25, 2);
    }
    // Se calcula una vez: el lienzo y la exportación usan el mismo papel.
    expect(getPaperGrain()).toBe(paper);
  });
});

describe("createCoverageTable (cuánto cubre el grafito)", () => {
  it("sin intensidad no pinta; con más intensidad o más relieve nunca cubre menos", () => {
    const table = createCoverageTable(graphite.fill);
    const at = (level: number, grain: number) => table[(level << 8) | grain];
    let paintedWithoutIntensity = 0;
    let lessWithMoreIntensity = 0;
    let lessWithMoreRelief = 0;
    for (let grain = 0; grain < 256; grain++) {
      if (at(0, grain) > 0) paintedWithoutIntensity++;
    }
    for (let level = 1; level < 256; level++) {
      for (let grain = 0; grain < 256; grain++) {
        if (at(level, grain) < at(level - 1, grain)) lessWithMoreIntensity++;
        if (grain > 0 && at(level, grain) < at(level, grain - 1)) {
          lessWithMoreRelief++;
        }
      }
    }
    expect(paintedWithoutIntensity).toBe(0);
    expect(lessWithMoreIntensity).toBe(0);
    expect(lessWithMoreRelief).toBe(0);
  });
});

describe("stampInTile (sellos de grano)", () => {
  const points: StrokePoint[] = Array.from({ length: 30 }, (_, i) => ({
    x: 20 + i * 7,
    y: 60 + (i % 2) * 40,
    pressure: 0.2 + 0.7 * ((i % 4) / 3),
  }));
  const stroke: BrushStroke = {
    brush: "graphite",
    color: { r: 0, g: 0, b: 0, a: 1 },
    size: 24,
    opacity: 1,
    seed: 5,
    hasPressure: true,
    points,
  };
  const falloff = createFalloff(graphite.hardness);
  const bounds = { width: TILE_SIZE, height: TILE_SIZE };

  const stamp = (intensity: Uint8Array, dabs: Dab[]) => {
    for (const dab of toDeviceDabs(dabs, { a: 1, d: 1, e: 0, f: 0 })) {
      stampInTile(intensity, 0, 0, dab, falloff, bounds);
    }
  };

  it("pintado por partes (en vivo) queda igual que de una vez (al soltar)", () => {
    const whole = new Uint8Array(TILE_SIZE * TILE_SIZE);
    stamp(
      whole,
      planDabs(stroke, graphite, createDabState(stroke), points, true)
    );

    const live = new Uint8Array(TILE_SIZE * TILE_SIZE);
    const state = createDabState(stroke);
    for (let start = 0; start < points.length; start += 4) {
      const chunk = points.slice(start, start + 4);
      const isLast = start + 4 >= points.length;
      stamp(live, planDabs(stroke, graphite, state, chunk, isLast));
    }

    expect(whole.some((value) => value > 0)).toBe(true);
    expect(live).toEqual(whole);
  });
});
