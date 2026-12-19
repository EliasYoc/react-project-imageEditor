import { describe, expect, it } from "vitest";
import type { StrokePoint } from "../../model/types";
import type { PixelRect } from "../webgl/tiles";
import type { BrushStroke } from "./brushStroke";
import { createDabState, planDabs, type Dab } from "./dabEngine";
import {
  DAB_FLOATS,
  GRAIN_TILE_SIDE,
  createGrainGrid,
  findPoolStart,
  toDeviceDab,
  type GrainGrid,
} from "./grainDabs";
import { TIP_SIZE, createGrainTip } from "./grainTip";
import { PAPER_SIZE, createPaperGrain, getPaperGrain } from "./paperGrain";
import { BRUSH_PRESETS, type GrainPreset } from "./presets";

const graphite = BRUSH_PRESETS.graphite as GrainPreset;
const IDENTITY = { a: 1, d: 1, e: 0, f: 0 };

const makeStroke = (points: StrokePoint[], size = 24): BrushStroke => ({
  brush: "graphite",
  color: { r: 0, g: 0, b: 0, a: 1 },
  size,
  opacity: 1,
  seed: 5,
  hasPressure: true,
  points,
});

describe("el papel", () => {
  const paper = getPaperGrain();
  const at = (x: number, y: number) => paper[y * PAPER_SIZE + x];

  it("está ecualizado: cada cuarto de las alturas ocupa un cuarto del papel", () => {
    expect(paper).toHaveLength(PAPER_SIZE * PAPER_SIZE);
    const quarters = [0, 0, 0, 0];
    for (const height of paper) quarters[height >> 6]++;
    for (const count of quarters) {
      expect(count / paper.length).toBeCloseTo(0.25, 2);
    }
  });

  it("se repite sin costuras y es siempre el mismo", () => {
    // Entre la última fila (o columna) y la primera cambia lo mismo que
    // entre dos vecinas cualesquiera.
    let inside = 0;
    let acrossEdge = 0;
    const last = PAPER_SIZE - 1;
    for (let i = 0; i < PAPER_SIZE; i++) {
      inside +=
        Math.abs(at(i, 100) - at(i, 101)) + Math.abs(at(100, i) - at(101, i));
      acrossEdge +=
        Math.abs(at(i, last) - at(i, 0)) + Math.abs(at(last, i) - at(0, i));
    }
    expect(acrossEdge / inside).toBeGreaterThan(0.75);
    expect(acrossEdge / inside).toBeLessThan(1.3);
    // El lienzo, al deshacer y la exportación usan el mismo papel.
    expect(getPaperGrain()).toBe(paper);
    expect(createPaperGrain()).toEqual(paper);
  });
});

describe("la punta", () => {
  it("se llena en el centro, cae hacia el borde y su borde queda a 0", () => {
    const tip = createGrainTip(graphite.tip);
    const center = TIP_SIZE / 2;
    // Suma y número de texels de cada anillo (cuartos del radio).
    const rings = [0, 0, 0, 0];
    const counts = [0, 0, 0, 0];
    let frame = 0;
    for (let y = 0; y < TIP_SIZE; y++) {
      for (let x = 0; x < TIP_SIZE; x++) {
        const value = tip[y * TIP_SIZE + x];
        const distance = Math.hypot(x + 0.5 - center, y + 0.5 - center);
        const ring = Math.floor((distance / center) * 4);
        if (ring < 4) {
          rings[ring] += value;
          counts[ring]++;
        }
        const isFrame =
          x === 0 || y === 0 || x === TIP_SIZE - 1 || y === TIP_SIZE - 1;
        if (isFrame) frame = Math.max(frame, value);
      }
    }
    const means = rings.map((sum, ring) => sum / counts[ring]);
    expect(means[0]).toBeGreaterThan(150);
    for (let ring = 1; ring < 4; ring++) {
      expect(means[ring]).toBeLessThan(means[ring - 1]);
    }
    expect(frame).toBe(0);
  });
});

describe("toDeviceDab (sellos para la GPU)", () => {
  const dab: Dab = {
    x: 30,
    y: 40,
    size: 10,
    alpha: 2,
    angle: 0.1,
    pressure: 1,
    heading: Math.PI / 2,
    seed: 1,
  };

  it("pasa el sello a píxeles del destino y gira la punta con el trazo", () => {
    const device = toDeviceDab(dab, { hasPressure: true }, graphite, {
      a: 2,
      d: 2,
      e: 10,
      f: 20,
    });
    expect(device.x).toBe(70);
    expect(device.y).toBe(100);
    expect(device.radius).toBe(10);
    expect(device.angle).toBeCloseTo(0.1 + Math.PI / 2);
    expect(device.depth).toBeCloseTo(graphite.depthPressure.max);
  });

  it("un sello de menos de un píxel se pinta más grande y con menos tinta: deja lo mismo", () => {
    const scale = 0.05;
    const big = toDeviceDab(dab, { hasPressure: true }, graphite, IDENTITY);
    const tiny = toDeviceDab(dab, { hasPressure: true }, graphite, {
      a: scale,
      d: scale,
      e: 0,
      f: 0,
    });
    expect(tiny.radius).toBe(1);
    // La tinta × el área del sello, a la escala del destino.
    expect(tiny.amount * tiny.radius ** 2).toBeCloseTo(
      big.amount * (big.radius * scale) ** 2
    );
  });

  it("una pasada deja la misma tinta con un pincel fino que con uno grueso", () => {
    // Tinta de todos los sellos × su diámetro, por píxel de recorrido. Con el
    // fino manda el espaciado mínimo (en píxeles), no el del preset.
    const inkPerPass = (size: number) => {
      const points = [
        { x: 0, y: 50, pressure: 1 },
        { x: 400, y: 50, pressure: 1 },
      ];
      const stroke = makeStroke(points, size);
      const dabs = planDabs(
        stroke,
        graphite,
        createDabState(stroke),
        points,
        true
      );
      let total = 0;
      for (const each of dabs) {
        total +=
          toDeviceDab(each, stroke, graphite, IDENTITY).amount * each.size;
      }
      return total / 400;
    };
    expect(inkPerPass(4)).toBeCloseTo(inkPerPass(40), 1);
    expect(inkPerPass(40)).toBeCloseTo(graphite.flow, 0);
  });

  it("la acuarela lleva más pigmento con más presión, pero moja lo mismo; el grafito no lo usa", () => {
    const watercolor = BRUSH_PRESETS.watercolor as GrainPreset;
    const at = (pressure: number) =>
      toDeviceDab(
        { ...dab, pressure },
        { hasPressure: true },
        watercolor,
        IDENTITY
      );
    expect(at(0).pigment).toBeCloseTo(
      watercolor.watercolor?.pigmentPressure.min ?? NaN
    );
    expect(at(1).pigment).toBeCloseTo(
      watercolor.watercolor?.pigmentPressure.max ?? NaN
    );
    expect(at(0.5).pigment).toBeGreaterThan(at(0).pigment);
    expect(at(0).amount).toBe(at(1).amount);
    expect(
      toDeviceDab(dab, { hasPressure: true }, graphite, IDENTITY).pigment
    ).toBe(1);
  });
});

describe("findPoolStart (el charco del final de la acuarela)", () => {
  const dabsAt = (xs: number[]): Dab[] =>
    xs.map((x) => ({
      x,
      y: 0,
      size: 10,
      alpha: 1,
      angle: 0,
      pressure: 1,
      heading: 0,
      seed: 0,
    }));

  it("son los sellos del último tramo, medido por el camino del trazo", () => {
    const line = dabsAt([0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100]);
    // A 20 del final entran; el de 70, a 30, ya no.
    expect(findPoolStart(line, 25)).toBe(8);
    // Ida y vuelta: el de x = 10 de la ida no es charco, aunque la vuelta
    // acabe cerca de él.
    expect(findPoolStart(dabsAt([0, 10, 20, 10, 0]), 15)).toBe(3);
  });

  it("si el trazo es más corto que el charco, todo él es charco", () => {
    expect(findPoolStart(dabsAt([0, 5, 10]), 25)).toBe(0);
    expect(findPoolStart(dabsAt([0]), 25)).toBe(0);
  });
});

describe("createGrainGrid (trozos del trazo)", () => {
  const bounds = { width: 1000, height: 700 };
  const side = GRAIN_TILE_SIDE;

  const union = (a: PixelRect | undefined, b: PixelRect): PixelRect => {
    if (!a) return b;
    const x = Math.min(a.x, b.x);
    const y = Math.min(a.y, b.y);
    return {
      x,
      y,
      width: Math.max(a.x + a.width, b.x + b.width) - x,
      height: Math.max(a.y + a.height, b.y + b.height) - y,
    };
  };

  /** Lo que se pinta de cada trozo (sumando las veces) y sus sellos al final. */
  const collect = (
    grid: GrainGrid,
    painted: Map<string, PixelRect>,
    dabs: Map<string, Float32Array>
  ) => {
    for (const { tile, rect } of grid.takeChanges()) {
      const key = `${tile.column},${tile.row}`;
      painted.set(key, union(painted.get(key), rect));
      dabs.set(key, tile.dabs.slice(0, tile.count * DAB_FLOATS));
    }
  };

  it("un sello en una esquina va a los cuatro trozos, y lo de fuera no cuenta", () => {
    const grid = createGrainGrid(bounds);
    const dab = {
      x: side,
      y: side,
      radius: 5,
      angle: 0,
      amount: 1,
      depth: 1,
      pigment: 1,
      pool: 0,
    };
    grid.add(dab);
    grid.add({ ...dab, x: -50, y: 20 });
    const changes = grid.takeChanges();
    expect(
      changes.map(({ tile }) => `${tile.column},${tile.row}`).sort()
    ).toEqual(["0,0", "0,1", "1,0", "1,1"]);
    for (const { tile, rect } of changes) {
      expect(tile.count).toBe(1);
      expect(rect.x).toBeGreaterThanOrEqual(tile.column * side);
      expect(rect.x + rect.width).toBeLessThanOrEqual((tile.column + 1) * side);
      // El radio y un píxel de margen, a cada lado de la esquina.
      expect(rect.width).toBe(6);
      expect(rect.height).toBe(6);
    }
    // Ya pintados: no queda nada por pintar.
    expect(grid.takeChanges()).toEqual([]);
  });

  it("en vivo (por partes) tiene los mismos sellos y pinta lo mismo que de una vez", () => {
    const points: StrokePoint[] = Array.from({ length: 40 }, (_, i) => ({
      x: 30 + i * 22,
      y: 120 + (i % 3) * 180,
      pressure: 0.2 + 0.7 * ((i % 4) / 3),
    }));
    const stroke = makeStroke(points);

    const whole = createGrainGrid(bounds);
    for (const dab of planDabs(
      stroke,
      graphite,
      createDabState(stroke),
      points,
      true
    )) {
      whole.add(toDeviceDab(dab, stroke, graphite, IDENTITY));
    }
    const wholePainted = new Map<string, PixelRect>();
    const wholeDabs = new Map<string, Float32Array>();
    collect(whole, wholePainted, wholeDabs);

    const live = createGrainGrid(bounds);
    const livePainted = new Map<string, PixelRect>();
    const liveDabs = new Map<string, Float32Array>();
    const state = createDabState(stroke);
    for (let start = 0; start < points.length; start += 4) {
      const isLast = start + 4 >= points.length;
      const chunk = points.slice(start, start + 4);
      for (const dab of planDabs(stroke, graphite, state, chunk, isLast)) {
        live.add(toDeviceDab(dab, stroke, graphite, IDENTITY));
      }
      collect(live, livePainted, liveDabs);
    }

    expect(wholePainted.size).toBeGreaterThan(3);
    expect(livePainted).toEqual(wholePainted);
    // Los mismos sellos en cada trozo y en el mismo orden: la suma en la GPU
    // da lo mismo.
    expect(liveDabs).toEqual(wholeDabs);
  });
});
