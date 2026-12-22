import { describe, expect, it } from "vitest";
import type { StrokePoint } from "../../model/types";
import type { PixelRect } from "../webgl/tiles";
import type { BrushStroke } from "./brushStroke";
import { createDabState, planDabs, type Dab } from "./dabEngine";
import {
  DAB_FLOATS,
  GRAIN_TILE_SIDE,
  createGrainGrid,
  toDeviceDab,
  type GrainGrid,
} from "./grainDabs";
import {
  OUTLINE_INDENT,
  TIP_CHANNELS,
  TIP_SIZE,
  createGrainTip,
  tipSizeScale,
} from "./grainTip";
import { PAPER_SIZE, createPaperGrain, getPaperGrain } from "./paperGrain";
import { BRUSH_PRESETS, type GrainPreset } from "./presets";

const graphite = BRUSH_PRESETS.graphite as GrainPreset;
const watercolor = BRUSH_PRESETS.watercolor as GrainPreset;
const chalk = BRUSH_PRESETS.chalk as GrainPreset;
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
  const CENTER = TIP_SIZE / 2;
  const INK = 0;
  const INSIDE = 1;
  const texel = (tip: Uint8Array, x: number, y: number, channel: number) =>
    tip[(y * TIP_SIZE + x) * TIP_CHANNELS + channel];
  const distanceToCenter = (x: number, y: number) =>
    Math.hypot(x + 0.5 - CENTER, y + 0.5 - CENTER);
  const isFrame = (x: number, y: number) =>
    x === 0 || y === 0 || x === TIP_SIZE - 1 || y === TIP_SIZE - 1;

  /** El mayor valor de `channel` en el marco de la textura. */
  const frameMax = (tip: Uint8Array, channel: number) => {
    let max = 0;
    for (let y = 0; y < TIP_SIZE; y++) {
      for (let x = 0; x < TIP_SIZE; x++) {
        if (isFrame(x, y)) max = Math.max(max, texel(tip, x, y, channel));
      }
    }
    return max;
  };

  /**
   * Hasta dónde llega la forma en cada una de `count` direcciones, en
   * texels: el último texel del rayo desde el centro con el verde > 0.
   */
  const outlineRadii = (tip: Uint8Array, count: number) =>
    Array.from({ length: count }, (_, index) => {
      const angle = (index / count) * Math.PI * 2;
      let reach = 0;
      for (let step = 0; step < CENTER * 4; step++) {
        const distance = step / 4;
        const x = Math.floor(CENTER + Math.cos(angle) * distance);
        const y = Math.floor(CENTER + Math.sin(angle) * distance);
        if (texel(tip, x, y, INSIDE) > 0) reach = distance;
      }
      return reach;
    });

  it("se llena en el centro, cae hacia el borde y su borde queda a 0", () => {
    const tip = createGrainTip(graphite.tip);
    // Suma y número de texels de cada anillo (cuartos del radio).
    const rings = [0, 0, 0, 0];
    const counts = [0, 0, 0, 0];
    for (let y = 0; y < TIP_SIZE; y++) {
      for (let x = 0; x < TIP_SIZE; x++) {
        const ring = Math.floor((distanceToCenter(x, y) / CENTER) * 4);
        if (ring < 4) {
          rings[ring] += texel(tip, x, y, INK);
          counts[ring]++;
        }
      }
    }
    const means = rings.map((sum, ring) => sum / counts[ring]);
    expect(means[0]).toBeGreaterThan(150);
    for (let ring = 1; ring < 4; ring++) {
      expect(means[ring]).toBeLessThan(means[ring - 1]);
    }
    expect(frameMax(tip, INK)).toBe(0);
  });

  it("sin irregularidad, su forma es el disco del sello: lo adentro baja recto del centro al borde", () => {
    const tip = createGrainTip(graphite.tip);
    let worst = 0;
    for (let y = 0; y < TIP_SIZE; y++) {
      for (let x = 0; x < TIP_SIZE; x++) {
        const circle = Math.max(0, 1 - distanceToCenter(x, y) / CENTER);
        const error = Math.abs(texel(tip, x, y, INSIDE) - 255 * circle);
        worst = Math.max(worst, error);
      }
    }
    // Solo el redondeo a 8 bits.
    expect(worst).toBeLessThanOrEqual(0.5);
  });

  it("con irregularidad es una mancha: su radio cambia con la dirección, sin salirse de la textura", () => {
    const tip = createGrainTip({ ...graphite.tip, irregularity: 1 });
    const radii = outlineRadii(tip, 360);
    const longest = Math.max(...radii);
    const shortest = Math.min(...radii);
    // Los salientes llegan al borde del sello; las entradas más hondas, a
    // 1 − OUTLINE_INDENT del radio (con un texel de margen por los pasos).
    expect(longest).toBeGreaterThan(CENTER - 2);
    expect(longest).toBeLessThanOrEqual(CENTER);
    expect(shortest).toBeGreaterThan(CENTER * (1 - OUTLINE_INDENT) - 1);
    expect(shortest).toBeLessThan(CENTER * (1 - OUTLINE_INDENT) + 1);
    expect(frameMax(tip, INK)).toBe(0);
    expect(frameMax(tip, INSIDE)).toBe(0);
  });

  it("la tinta acaba con la forma: donde no llega la forma, no deja nada", () => {
    const tip = createGrainTip({ ...graphite.tip, irregularity: 1 });
    for (let y = 0; y < TIP_SIZE; y++) {
      for (let x = 0; x < TIP_SIZE; x++) {
        if (texel(tip, x, y, INSIDE) === 0) {
          expect(texel(tip, x, y, INK)).toBe(0);
        }
      }
    }
  });

  it("la misma punta sale siempre igual", () => {
    const shape = { ...graphite.tip, irregularity: 0.6 };
    expect(createGrainTip(shape)).toEqual(createGrainTip(shape));
  });

  it("con irregularidad se pinta más grande: su forma mide, de media, lo que el disco", () => {
    expect(tipSizeScale(graphite.tip)).toBe(1);
    for (const irregularity of [0.35, 1]) {
      const shape = { ...graphite.tip, irregularity };
      const radii = outlineRadii(createGrainTip(shape), 360);
      const meanRadius = radii.reduce((sum, r) => sum + r, 0) / radii.length;
      // Medio texel de margen por los pasos del rayo.
      expect(meanRadius * tipSizeScale(shape)).toBeCloseTo(CENTER, 0);
    }
    const dab: Dab = {
      x: 0,
      y: 0,
      size: 10,
      alpha: 1,
      angle: 0,
      pressure: 1,
      heading: 0,
      isFirst: false,
      seed: 1,
    };
    const { radius } = toDeviceDab(
      dab,
      { hasPressure: true },
      watercolor,
      IDENTITY
    );
    expect(radius).toBeCloseTo(5 * tipSizeScale(watercolor.tip));
    expect(radius).toBeGreaterThan(5);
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
    isFirst: false,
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
    expect(device.depth).toBe(graphite.paper?.depthPressure.max);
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

  it("un toque con la acuarela deja mancha: su primer sello moja de más; con el grafito, no", () => {
    const points = [{ x: 50, y: 50, pressure: 0.5 }];
    const tap = makeStroke(points, 40);
    const dabs = planDabs(tap, watercolor, createDabState(tap), points, true);
    expect(dabs).toHaveLength(1);
    const [landing] = dabs;
    expect(landing.isFirst).toBe(true);
    const following = { ...landing, isFirst: false };
    const amount = (preset: GrainPreset, dab: Dab) =>
      toDeviceDab(dab, tap, preset, IDENTITY).amount;

    // Por encima del límite más alto de la mancha (el borde ondula).
    const edgeWater = watercolor.watercolor?.edgeWater ?? NaN;
    const waviness = watercolor.watercolor?.edgeWaviness ?? NaN;
    expect(amount(watercolor, landing)).toBeGreaterThan(
      edgeWater * (1 + waviness)
    );
    // Los demás mojan su parte de una pasada, como antes.
    expect(amount(watercolor, following)).toBeCloseTo(
      following.alpha * watercolor.spacing
    );
    expect(amount(graphite, landing)).toBe(amount(graphite, following));
  });

  it("un toque con la tiza deja una pasada entera; al avanzar el trazo, solo su parte", () => {
    const points = [{ x: 50, y: 50, pressure: 0.5 }];
    const tap = makeStroke(points, 40);
    const [first] = planDabs(tap, chalk, createDabState(tap), points, true);
    const amountAfter = (travelled: number) =>
      toDeviceDab(first, tap, chalk, IDENTITY, travelled).amount;

    expect(amountAfter(0)).toBeCloseTo(first.alpha);
    expect(amountAfter(first.size / 2)).toBeCloseTo(first.alpha / 2);
    // Un trazo más largo que la punta empieza igual de oscuro que sigue.
    expect(amountAfter(first.size)).toBeCloseTo(first.alpha * chalk.spacing);
    expect(amountAfter(500)).toBe(amountAfter(first.size));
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

  it("cambiar el primer sello repinta su sitio, sin añadir otro", () => {
    const grid = createGrainGrid(bounds);
    const first = {
      x: 100,
      y: 100,
      radius: 9,
      angle: 0,
      amount: 1,
      depth: 1,
      pigment: 1,
    };
    grid.add(first);
    grid.add({ ...first, x: 150, amount: 0.25 });
    grid.takeChanges();

    grid.replaceFirst({ ...first, amount: 0.5 });
    const [{ tile, rect }] = grid.takeChanges();
    expect(rect).toEqual({ x: 90, y: 90, width: 20, height: 20 });
    expect(tile.count).toBe(2);
    const amounts = [0, 1].map((dab) => tile.dabs[dab * DAB_FLOATS + 4]);
    expect(amounts).toEqual([0.5, 0.25]);
  });

  it("el final provisional se quita al seguir el trazo, y su sitio se repinta", () => {
    const grid = createGrainGrid(bounds);
    const dab = {
      x: 100,
      y: 100,
      radius: 9,
      angle: 0,
      amount: 1,
      depth: 1,
      pigment: 1,
    };
    // El segundo final cae en otro trozo: el primero se queda sin él.
    grid.add(dab);
    grid.replaceEnding([
      { ...dab, x: 150 },
      { ...dab, x: 200 },
    ]);
    grid.takeChanges();
    grid.replaceEnding([{ ...dab, x: side + 100 }]);
    const tiles = grid.takeChanges();
    expect(tiles.map(({ tile }) => tile.count)).toEqual([1, 1]);
    expect(tiles[0].rect).toEqual({ x: 140, y: 90, width: 70, height: 20 });

    grid.add({ ...dab, x: 110 });
    grid.replaceEnding([]);
    const [left, right] = grid.takeChanges().map(({ tile }) => tile);
    expect([left.count, right.count].sort()).toEqual([0, 2]);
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
