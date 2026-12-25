import { describe, expect, it } from "vitest";
import type { Point, StrokePoint } from "../../model/types";
import type { BrushStroke } from "./brushStroke";
import { createDabState, forkDabState, planDabs, type Dab } from "./dabEngine";
import { stampFigure } from "./dabRenderer";
import { createFlatTip } from "./flatTip";
import { createInkOutliner } from "./inkEngine";
import {
  BRUSH_PRESETS,
  BRUSH_PRESET_IDS,
  STAMP_FIGURES,
  brushEffect,
  canFillCanvas,
  usesStampShape,
  type DabParams,
  type DabPreset,
  type GrainPreset,
  type InkPreset,
} from "./presets";
import { pressureFactor } from "./pressure";
import { createRandom } from "./random";
import { createSmoothPathState, smoothPath } from "./smoothPath";
import { pullRope, ropeLength, stabilizePoints } from "./stabilizer";
import { tipBucket } from "./tips";

const point = (x: number, y: number, pressure = 0.5): StrokePoint => ({
  x,
  y,
  pressure,
});

const stroke = (
  brush: BrushStroke["brush"],
  points: StrokePoint[],
  extra: Partial<BrushStroke> = {}
): BrushStroke => ({
  brush,
  color: { r: 0, g: 0, b: 0, a: 1 },
  size: 20,
  opacity: 1,
  seed: 1234,
  hasPressure: false,
  points,
  ...extra,
});

/** Un zigzag con presión variable (para probar con datos realistas). */
const zigzag = (count = 40) =>
  Array.from({ length: count }, (_, i) =>
    point(i * 7, (i % 2) * 15 + i, 0.2 + 0.6 * ((i % 5) / 4))
  );

/** Procesa los puntos en trozos de distinto tamaño, como llegan en vivo. */
const planInChunks = (s: BrushStroke, preset: DabParams, sizes: number[]) => {
  const state = createDabState(s);
  const dabs: Dab[] = [];
  let index = 0;
  for (const size of sizes) {
    dabs.push(
      ...planDabs(s, preset, state, s.points.slice(index, index + size), false)
    );
    index += size;
  }
  dabs.push(...planDabs(s, preset, state, s.points.slice(index), true));
  return dabs;
};

describe("createRandom", () => {
  it("la misma semilla da la misma secuencia; otra semilla, otra", () => {
    const a = createRandom(42);
    const b = createRandom(42);
    const c = createRandom(43);
    const seqA = [a(), a(), a()];
    expect([b(), b(), b()]).toEqual(seqA);
    expect([c(), c(), c()]).not.toEqual(seqA);
    for (const value of seqA) {
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
  });

  it("una copia sigue con los mismos números, sin mover el original", () => {
    const original = createRandom(42);
    original();
    const copy = original.fork();
    const ahead = [copy(), copy(), copy()];
    expect([original(), original(), original()]).toEqual(ahead);
  });
});

describe("pressureFactor", () => {
  const range = { min: 0.2, max: 1 };
  it("interpola entre min y max con presión real", () => {
    expect(pressureFactor(0, range, true)).toBeCloseTo(0.2);
    expect(pressureFactor(0.5, range, true)).toBeCloseTo(0.6);
    expect(pressureFactor(1, range, true)).toBeCloseTo(1);
  });
  it("sin presión real (ratón, dedo) usa el máximo", () => {
    expect(pressureFactor(0.5, range, false)).toBe(1);
  });
});

describe("estabilizador (cuerda)", () => {
  it("dentro de la cuerda el trazo no se mueve; al tensarla, la sigue", () => {
    const anchor = point(0, 0);
    expect(pullRope(anchor, point(5, 0), 10)).toBeNull();
    expect(pullRope(anchor, point(25, 0, 0.8), 10)).toEqual(point(15, 0, 0.8));
  });

  it("el primer punto se toma tal cual", () => {
    expect(pullRope(null, point(3, 4), 10)).toEqual(point(3, 4));
  });

  it("la cuerda se mide en píxeles de pantalla: con zoom es más corta en el documento", () => {
    expect(ropeLength(1, 1)).toBe(30);
    expect(ropeLength(1, 2)).toBe(15);
    expect(ropeLength(0, 1)).toBe(0);
  });

  it("suaviza el temblor: el resultado tiene menos zigzag que la entrada", () => {
    const shaky = Array.from({ length: 50 }, (_, i) =>
      point(i * 4, i % 2 ? 3 : -3)
    );
    const { points } = stabilizePoints(null, shaky, 8);
    const amplitude = Math.max(...points.slice(5).map((p) => Math.abs(p.y)));
    expect(amplitude).toBeLessThan(3);
  });

  it("por partes da lo mismo que de una vez", () => {
    const input = zigzag();
    const whole = stabilizePoints(null, input, 6).points;
    let anchor: StrokePoint | null = null;
    const parts: StrokePoint[] = [];
    for (const p of input) {
      const result = stabilizePoints(anchor, [p], 6);
      parts.push(...result.points);
      anchor = result.anchor;
    }
    expect(parts).toEqual(whole);
  });
});

describe("smoothPath", () => {
  it("empieza en el primer punto y termina en el último (con isFinal)", () => {
    const out = smoothPath(
      createSmoothPathState(),
      [point(0, 0), point(10, 0), point(20, 10)],
      true
    );
    expect(out[0]).toEqual(point(0, 0));
    expect(out.at(-1)).toEqual(point(20, 10));
  });

  it("aproxima las curvas con tramos de 2 px como mucho (el último, recto, va entero)", () => {
    const out = smoothPath(
      createSmoothPathState(),
      [point(0, 0), point(100, 0), point(100, 100)],
      true
    );
    const curve = out.slice(0, -1);
    expect(curve.length).toBeGreaterThan(40);
    for (let i = 1; i < curve.length; i++) {
      const step = Math.hypot(
        curve[i].x - curve[i - 1].x,
        curve[i].y - curve[i - 1].y
      );
      expect(step).toBeLessThanOrEqual(2.01);
    }
  });

  it("por partes da exactamente lo mismo que de una vez", () => {
    const input = zigzag();
    const whole = smoothPath(createSmoothPathState(), input, true);
    const state = createSmoothPathState();
    const parts = [
      ...smoothPath(state, input.slice(0, 3), false),
      ...smoothPath(state, input.slice(3, 17), false),
      ...smoothPath(state, input.slice(17), true),
    ];
    expect(parts).toEqual(whole);
  });
});

describe("planDabs (los sellos de un trazo)", () => {
  const pencil = BRUSH_PRESETS.pencil as GrainPreset;
  const airbrush = BRUSH_PRESETS.airbrush as GrainPreset;

  it("un toque deja un sello", () => {
    const s = stroke("airbrush", [point(5, 5)]);
    const dabs = planDabs(s, airbrush, createDabState(s), s.points, true);
    expect(dabs).toHaveLength(1);
    expect(dabs[0]).toMatchObject({ x: 5, y: 5, size: 20 });
  });

  it("separa los sellos según el espaciado del preset", () => {
    // Aerógrafo: espaciado 0.08 × 20 px = 1.6 px → 100 px / 1.6 ≈ 62 sellos.
    const s = stroke("airbrush", [point(0, 0), point(100, 0)]);
    const dabs = planDabs(s, airbrush, createDabState(s), s.points, true);
    expect(dabs.length).toBeGreaterThan(60);
    expect(dabs.length).toBeLessThan(66);
  });

  it("por partes da los mismos sellos que de una vez, incluida la variación aleatoria", () => {
    const s = stroke("pencil", zigzag(), { hasPressure: true });
    const whole = planDabs(s, pencil, createDabState(s), s.points, true);
    const chunked = planInChunks(s, pencil, [1, 4, 9, 2]);
    expect(chunked).toEqual(whole);
  });

  it("acabar el trazo en cada tanda, con una copia del estado, no cambia cómo sigue", () => {
    const s = stroke("pencil", zigzag(), { hasPressure: true });
    const state = createDabState(s);
    const dabs: Dab[] = [];
    for (let count = 4; count <= s.points.length; count += 4) {
      const chunk = s.points.slice(count - 4, count);
      dabs.push(...planDabs(s, pencil, state, chunk, false));
      // Como si se soltara ahí, con un punto más hasta el puntero.
      const tail = [point(300, count)];
      const ending = planDabs(s, pencil, forkDabState(state), tail, true);
      const released = [...s.points.slice(0, count), ...tail];
      expect([...dabs, ...ending]).toEqual(
        planDabs(s, pencil, createDabState(s), released, true)
      );
    }
  });

  it("con giro graduado, por partes da los mismos sellos, y dos seguidos giran poco", () => {
    const drifting: DabParams = {
      ...pencil,
      jitter: { ...pencil.jitter, angle: 0 },
      angleDrift: { amount: 0.5, length: 4 },
    };
    const s = stroke("pencil", zigzag(), { hasPressure: true });
    const whole = planDabs(s, drifting, createDabState(s), s.points, true);
    expect(planInChunks(s, drifting, [1, 4, 9, 2])).toEqual(whole);
    const turns = whole
      .slice(1)
      .map((dab, index) => Math.abs(dab.angle - whole[index].angle));
    // Un sello cada ~1,2 px y un cambio de rumbo cada 80 px (4 pinceles):
    // entre dos sellos gira como mucho 1,5 × media vuelta × 1,2 / 80
    // (≈ 0,07 rad).
    expect(Math.max(...turns)).toBeLessThan(Math.PI / 20);
    expect(Math.max(...turns)).toBeGreaterThan(0);
  });

  it("un punto repetido (el pincel quieto) es un sello más ahí, si suelta pintura quieto", () => {
    const spray = BRUSH_PRESETS.spray as DabPreset;
    const still = Array.from({ length: 5 }, () => point(40, 0));
    const points = [point(0, 0), ...still, point(90, 0)];
    const s = stroke("spray", points);
    const plan = (params: DabParams, path: StrokePoint[]) =>
      planDabs(s, params, createDabState(s), path, true);

    const dabs = plan(spray, points);
    const moving = plan(spray, [point(0, 0), point(40, 0), point(90, 0)]);
    // El primero de los cinco es llegar; los otros cuatro, quedarse.
    expect(dabs.filter(({ x, y }) => x === 40 && y === 0)).toHaveLength(4);
    expect(dabs.length).toBeGreaterThanOrEqual(moving.length + 3);
    expect(planInChunks(s, spray, [2, 1, 1, 2])).toEqual(dabs);

    const without = plan({ ...spray, buildsUp: false }, points);
    expect(without.filter(({ x }) => x === 40)).toHaveLength(0);
  });

  it("la misma semilla repite el trazo; otra semilla cambia la variación", () => {
    const a = stroke("pencil", zigzag());
    const plan = (s: BrushStroke) =>
      planDabs(s, pencil, createDabState(s), s.points, true);
    expect(plan({ ...a })).toEqual(plan(a));
    expect(plan({ ...a, seed: 99 })).not.toEqual(plan(a));
  });

  it("con lápiz real, más presión = sellos más grandes y opacos", () => {
    const soft = stroke("pencil", [point(0, 0, 0.1)], { hasPressure: true });
    const hard = stroke("pencil", [point(0, 0, 1)], { hasPressure: true });
    const [dabSoft] = planDabs(
      soft,
      { ...pencil, jitter: { size: 0, angle: 0, scatter: 0, opacity: 0 } },
      createDabState(soft),
      soft.points,
      true
    );
    const [dabHard] = planDabs(
      hard,
      { ...pencil, jitter: { size: 0, angle: 0, scatter: 0, opacity: 0 } },
      createDabState(hard),
      hard.points,
      true
    );
    expect(dabHard.size).toBeGreaterThan(dabSoft.size);
    expect(dabHard.alpha).toBeGreaterThan(dabSoft.alpha);
  });
});

describe("pincel de formas", () => {
  const shapes = BRUSH_PRESETS.shapes as DabPreset;
  const line = (shape?: BrushStroke["shape"]) =>
    stroke("shapes", [point(0, 0), point(600, 0)], { shape });
  const plan = (s: BrushStroke) =>
    planDabs(s, shapes, createDabState(s), s.points, true);

  it("solo el preset de formas usa la figura del trazo", () => {
    expect(BRUSH_PRESET_IDS.filter(usesStampShape)).toEqual(["shapes"]);
  });

  it("deja las figuras separadas: cada sello queda lejos del anterior", () => {
    const dabs = plan(line());
    expect(dabs.length).toBeGreaterThan(10);
    for (let i = 1; i < dabs.length; i++) {
      const gap = Math.hypot(
        dabs[i].x - dabs[i - 1].x,
        dabs[i].y - dabs[i - 1].y
      );
      // Tamaño 20: sin separación serían una línea continua.
      expect(gap).toBeGreaterThan(20);
    }
  });

  it("estampa la figura del trazo (círculos si no tiene ninguna)", () => {
    const [dab] = plan(line("star"));
    expect(stampFigure(line("star"), dab)).toBe("star");
    expect(stampFigure(line("square"), dab)).toBe("square");
    expect(stampFigure(line(), dab)).toBe("circle");
  });

  it("la mezcla usa todas las figuras y se repite con la misma semilla", () => {
    const mix = line("mix");
    const figures = plan(mix).map((dab) => stampFigure(mix, dab));
    expect(new Set(figures)).toEqual(new Set(STAMP_FIGURES));
    expect(plan({ ...mix }).map((dab) => stampFigure(mix, dab))).toEqual(
      figures
    );
    expect(
      plan({ ...mix, seed: 99 }).map((dab) => stampFigure(mix, dab))
    ).not.toEqual(figures);
  });
});

describe("motor de tinta", () => {
  const outlinerOf = (s: BrushStroke) =>
    createInkOutliner(s, BRUSH_PRESETS[s.brush] as InkPreset);
  const outlinesOf = (s: BrushStroke) => outlinerOf(s).finish(s.points);
  /** Lo que ocupan los contornos, a lo ancho y a lo alto. */
  const extent = (outlines: Point[][]) => {
    const span = (axis: "x" | "y") => {
      const values = outlines.flat().map((p) => p[axis]);
      return Math.max(...values) - Math.min(...values);
    };
    return { width: span("x"), height: span("y") };
  };
  const line = (pressure: number) =>
    Array.from({ length: 30 }, (_, i) => point(i * 5, 0, pressure));
  const pressed = { hasPressure: true };
  const heightOf = (s: BrushStroke) => extent(outlinesOf(s)).height;

  it("el Marcador tiene grosor constante (no depende de la presión)", () => {
    const light = heightOf(stroke("marker", line(0.1), pressed));
    const heavy = heightOf(stroke("marker", line(1), pressed));
    expect(light).toBeCloseTo(heavy, 0);
    expect(heavy).toBeCloseTo(20, 0);
  });

  it("la Pluma engrosa con la presión; con la mitad, mide su tamaño", () => {
    const height = (pressure: number) =>
      heightOf(stroke("pen", line(pressure), pressed));
    expect(height(0.5)).toBeCloseTo(20, 0);
    expect(height(1)).toBeGreaterThan(height(0.2) * 1.5);
  });

  it("el Borrador duro mide su tamaño con el ratón y adelgaza con un lápiz", () => {
    expect(heightOf(stroke("eraserHard", line(0.5)))).toBeCloseTo(20, 0);
    expect(heightOf(stroke("eraserHard", line(0), pressed))).toBeCloseTo(10, 0);
  });

  it("un toque deja un punto del tamaño del pincel, también si la mano se mueve un poco", () => {
    for (const wobble of [0, 1, 3]) {
      const tap = [point(10, 10), ...(wobble ? [point(10 + wobble, 10)] : [])];
      const { width, height } = extent(outlinesOf(stroke("pen", tap, pressed)));
      expect(height).toBeGreaterThan(19);
      expect(width).toBeGreaterThan(19);
      expect(width).toBeLessThan(21 + wobble);
    }
  });

  it("el grosor no depende de cuántos puntos lleguen", () => {
    const sparse = [point(0, 0), point(75, 0), point(150, 0)];
    expect(heightOf(stroke("pen", sparse, pressed))).toBeCloseTo(
      heightOf(stroke("pen", line(0.5), pressed)),
      1
    );
  });

  it("en una esquina cerrada empieza otro trozo, con el extremo redondo", () => {
    const corner = [point(0, 0), point(60, 0), point(0, 6)];
    expect(outlinesOf(stroke("pen", line(0.5), pressed))).toHaveLength(1);
    expect(outlinesOf(stroke("pen", corner, pressed)).length).toBeGreaterThan(
      1
    );
  });

  it("por partes (en vivo) salen los mismos contornos que de una vez", () => {
    const random = createRandom(7);
    const scribble = Array.from({ length: 400 }, (_, i) =>
      point(
        300 + 250 * Math.sin(i / 9) + 3 * random(),
        200 + 150 * Math.cos(i / 23) + 3 * random(),
        random()
      )
    );
    for (const brush of ["pen", "marker", "calligraphy"] as const) {
      const whole = stroke(brush, scribble, pressed);
      const outliner = outlinerOf(whole);
      const settled: Point[][] = [];
      for (let from = 0; from < scribble.length;) {
        const to = from + 1 + Math.floor(random() * 12);
        settled.push(...outliner.add(scribble.slice(from, to)));
        // Ver cómo queda la punta no cambia lo que sigue.
        outliner.finish([]);
        from = to;
      }
      expect(settled.length).toBeGreaterThan(3);
      expect([...settled, ...outliner.finish([])]).toEqual(outlinesOf(whole));
    }
  });

  describe("punta plana", () => {
    const tip = createFlatTip({ shape: "flat", ratio: 0.2, angle: 0 });
    const at = (x: number, y: number) => ({ x, y, radius: 10 });
    /** Área con signo: el signo es el sentido en que gira el contorno. */
    const area = (polygon: Point[]) =>
      polygon.reduce((sum, p, i) => {
        const next = polygon[(i + 1) % polygon.length];
        return sum + (p.x * next.y - next.x * p.y) / 2;
      }, 0);

    it("un toque deja la punta entera", () => {
      const { width, height } = extent([tip.outline([at(0, 0)])]);
      expect(width).toBeCloseTo(20);
      expect(height).toBeCloseTo(4);
    });

    it("el trazo sale ancho o fino según la dirección", () => {
      const across = tip.outline([at(0, 0), at(100, 0)]);
      const down = tip.outline([at(0, 0), at(0, 100)]);
      expect(extent([across]).width).toBeCloseTo(120);
      expect(extent([across]).height).toBeCloseTo(4);
      expect(extent([down]).width).toBeCloseTo(20);
      expect(extent([down]).height).toBeCloseTo(104);
      // La zona barrida: el recorrido por el ancho, más la punta.
      const tipArea = Math.abs(area(tip.outline([at(0, 0)])));
      expect(Math.abs(area(down))).toBeCloseTo(100 * 20 + tipArea, 5);
    });

    it("al dar la vuelta, los contornos giran en el mismo sentido (juntos no dejan huecos)", () => {
      const loop = Array.from({ length: 80 }, (_, i) =>
        point(100 + 40 * Math.cos(i / 10), 100 + 40 * Math.sin(i / 10))
      );
      const outlines = outlinesOf(stroke("calligraphy", loop));
      expect(outlines.length).toBeGreaterThan(4);
      const [first, ...rest] = outlines.map((outline) =>
        Math.sign(area(outline))
      );
      expect(rest.every((sign) => sign === first)).toBe(true);
    });
  });
});

describe("presets", () => {
  it("todos tienen nombre, tipo y ajustes válidos", () => {
    for (const id of BRUSH_PRESET_IDS) {
      const preset = BRUSH_PRESETS[id];
      expect(preset.id).toBe(id);
      expect(preset.name).not.toBe("");
      expect(preset.defaults.size).toBeGreaterThanOrEqual(1);
      expect(preset.defaults.opacity).toBeGreaterThan(0);
      expect(preset.defaults.opacity).toBeLessThanOrEqual(1);
    }
  });

  it("los borradores borran (destination-out) y el resto pinta", () => {
    for (const id of BRUSH_PRESET_IDS) {
      const { kind, blend } = BRUSH_PRESETS[id];
      expect(blend === "destination-out").toBe(kind === "eraser");
    }
  });

  it("la Caligrafía es una punta plana, fina e inclinada, que pinta opaca", () => {
    const { tip, blend, defaults } = BRUSH_PRESETS.calligraphy as InkPreset;
    expect(tip).toMatchObject({ shape: "flat" });
    expect(tip.shape === "flat" && tip.ratio).toBeLessThan(0.3);
    expect(tip.shape === "flat" && tip.angle).not.toBe(0);
    expect(blend).toBe("source-over");
    expect(defaults.opacity).toBe(1);
  });

  it("solo el Desenfoque y Mezclar con agua actúan sobre lo pintado en vez de pintar con color", () => {
    expect(BRUSH_PRESET_IDS.filter((id) => brushEffect(id) !== null)).toEqual([
      "blur",
      "wetBlender",
    ]);
    expect(brushEffect("blur")).toBe("blur");
    expect(brushEffect("wetBlender")).toBe("smudge");
  });

  it("solo con Mezclar con agua no se puede rellenar el lienzo", () => {
    expect(BRUSH_PRESET_IDS.filter((id) => !canFillCanvas(id))).toEqual([
      "wetBlender",
    ]);
  });
});

describe("tipBucket", () => {
  it("redondea a la potencia de 2 que cubre el tamaño (de 4 a 1024)", () => {
    expect(tipBucket(1)).toBe(4);
    expect(tipBucket(20)).toBe(32);
    expect(tipBucket(64)).toBe(64);
    expect(tipBucket(5000)).toBe(1024);
  });
});
