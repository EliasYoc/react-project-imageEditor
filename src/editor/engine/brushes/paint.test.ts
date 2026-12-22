import { beforeEach, describe, expect, it, vi } from "vitest";
import { blurLayers } from "./blur";
import type { BrushStroke } from "./brushStroke";
import type { Dab } from "./dabEngine";
import { drawDabs } from "./dabRenderer";
import {
  createLiveRenderer,
  paintBlurMask,
  paintStroke,
  strokeBlend,
} from "./paint";
import { BRUSH_PRESETS, type DabPreset } from "./presets";

// jsdom no tiene canvas 2D: las puntas de los sellos se sustituyen por un
// objeto cualquiera (solo se comprueba qué se dibuja y cómo se compone).
vi.mock("./tips", () => ({
  getTip: (tip: unknown, color: unknown) => ({ tip, color }),
  tipSide: (_tip: unknown, size: number) => size,
  tipDrawScale: () => 1,
}));

const fakes = vi.hoisted(() => ({
  /** La "copia desenfocada": cuatro veces más pequeña que el lienzo de prueba. */
  blurred: { name: "copia desenfocada", width: 100, height: 50 },
  /** Los canvas que crea el motor (el del trazo de desenfoque en curso). */
  canvases: [] as { width: number; height: number; ctx: unknown }[],
}));

// El desenfoque lee píxeles (no se puede en jsdom): aquí solo se comprueba
// con qué se llama y en qué orden.
vi.mock("./blur", () => ({
  blurLayers: vi.fn(() => fakes.blurred),
  revealBlurred: (
    ctx: { record: (op: string, args: unknown[]) => void },
    blurred: unknown
  ) => ctx.record("revealBlurred", [blurred]),
}));

vi.mock("../../../lib/canvas", () => ({
  createCanvas: (size: { width: number; height: number }) => {
    const ctx = createContext("batch", size.width, size.height);
    const canvas = { ...size, ctx, getContext: () => ctx };
    fakes.canvases.push(canvas);
    return canvas;
  },
  get2dContext: (canvas: { getContext: () => unknown }) => canvas.getContext(),
}));

/** Todas las llamadas, de todos los contextos, en orden: "contexto:operación". */
const timeline: string[] = [];

beforeEach(() => {
  timeline.length = 0;
  fakes.canvases.length = 0;
  vi.mocked(blurLayers).mockClear();
});

/** Contexto falso que registra las llamadas y el estado en cada una. */
const createContext = (name: string, width = 100, height = 100) => {
  const calls: { op: string; alpha: number; blend: string; args: unknown[] }[] =
    [];
  const stack: { alpha: number; blend: string }[] = [];
  const ctx = {
    name,
    canvas: { width, height },
    globalAlpha: 1,
    globalCompositeOperation: "source-over",
    fillStyle: "",
    calls,
    record(op: string, args: unknown[]) {
      timeline.push(`${name}:${op}`);
      calls.push({
        op,
        alpha: ctx.globalAlpha,
        blend: ctx.globalCompositeOperation,
        args,
      });
    },
    save: () =>
      stack.push({
        alpha: ctx.globalAlpha,
        blend: ctx.globalCompositeOperation,
      }),
    restore: () => {
      const state = stack.pop();
      if (state) {
        ctx.globalAlpha = state.alpha;
        ctx.globalCompositeOperation = state.blend;
      }
    },
    getTransform: () => ({ a: 1, b: 0 }),
    setTransform: (...args: unknown[]) => ctx.record("setTransform", args),
    clearRect: (...args: unknown[]) => ctx.record("clearRect", args),
    fillRect: (...args: unknown[]) =>
      ctx.record("fillRect", [ctx.fillStyle, ...args]),
    beginPath: () => {},
    rect: () => {},
    clip: () => {},
    moveTo: () => {},
    lineTo: () => {},
    quadraticCurveTo: () => {},
    closePath: () => {},
    fill: () => ctx.record("fill", []),
    drawImage: (...args: unknown[]) => ctx.record("drawImage", args),
    translate: () => {},
    rotate: () => {},
  };
  return ctx;
};

const asCtx = (ctx: ReturnType<typeof createContext>) =>
  ctx as unknown as CanvasRenderingContext2D;

const createScratch = () => {
  const buffer = createContext("buffer");
  const scratch = { width: 0, height: 0, getContext: () => buffer };
  return { buffer, scratch: scratch as unknown as HTMLCanvasElement };
};

const stroke = (brush: BrushStroke["brush"], opacity: number): BrushStroke => ({
  brush,
  color: { r: 10, g: 20, b: 30, a: 1 },
  size: 10,
  opacity,
  seed: 1,
  hasPressure: false,
  points: [
    { x: 10, y: 10, pressure: 0.5 },
    { x: 60, y: 40, pressure: 0.5 },
  ],
});

describe("paintStroke", () => {
  it("opacidad 1 y modo normal: pinta directamente, sin búfer", () => {
    const target = createContext("target");
    const { buffer, scratch } = createScratch();
    paintStroke(asCtx(target), stroke("marker", 1), scratch);

    expect(target.calls.map((c) => c.op)).toEqual(["fill"]);
    expect(buffer.calls).toEqual([]);
  });

  it("con opacidad: dibuja la forma en el búfer y la compone una sola vez con esa opacidad", () => {
    const target = createContext("target", 300, 200);
    const { buffer, scratch } = createScratch();
    paintStroke(asCtx(target), stroke("marker", 0.4), scratch);

    // El búfer se ajusta al tamaño del destino y se limpia antes de usarse.
    expect(scratch.width).toBe(300);
    expect(buffer.calls.map((c) => c.op)).toEqual([
      "setTransform",
      "clearRect",
      "setTransform",
      "fill",
    ]);
    // La forma va opaca al búfer…
    expect(buffer.calls.at(-1)?.alpha).toBe(1);
    // …y se compone con la opacidad del trazo.
    const composite = target.calls.find((c) => c.op === "drawImage");
    expect(composite).toMatchObject({ alpha: 0.4, blend: "source-over" });
    expect(composite?.args[0]).toBe(scratch);
    // El contexto del destino queda como estaba.
    expect(target.globalAlpha).toBe(1);
    expect(target.globalCompositeOperation).toBe("source-over");
  });

  it("el resaltador (multiply) siempre pasa por el búfer", () => {
    const target = createContext("target");
    const { buffer, scratch } = createScratch();
    paintStroke(asCtx(target), stroke("highlighter", 1), scratch);

    expect(buffer.calls.at(-1)?.op).toBe("fill");
    expect(target.calls.at(-1)).toMatchObject({
      op: "drawImage",
      blend: "multiply",
    });
  });

  it("los borradores componen con destination-out", () => {
    const target = createContext("target");
    paintStroke(
      asCtx(target),
      stroke("eraserHard", 1),
      createScratch().scratch
    );
    expect(strokeBlend(stroke("eraserHard", 1))).toBe("destination-out");
    expect(target.calls.every((c) => c.blend === "destination-out")).toBe(true);
  });
});

/** Lo que se dibujó en un contexto (sin los cambios de transformación). */
const draws = (ctx: ReturnType<typeof createContext>) =>
  ctx.calls.filter((call) => call.op === "drawImage");

/** Si lo dibujado es una punta (falsa), y no otro canvas. */
const isStamp = ({ args }: { args: unknown[] }) =>
  Object.hasOwn(args[0] as object, "tip");

describe("desenfoque", () => {
  it("desenfoca la capa en el sitio: le quita la máscara y le suma la copia desenfocada", () => {
    const target = createContext("target", 300, 200);
    const { buffer, scratch } = createScratch();
    paintStroke(asCtx(target), stroke("blur", 0.6), scratch);

    // La copia desenfocada es de la propia capa.
    expect(blurLayers).toHaveBeenCalledTimes(1);
    const [sources, size] = vi.mocked(blurLayers).mock.calls[0];
    expect(sources).toEqual([{ image: target.canvas }]);
    expect(size).toBe(target.canvas);

    // capa × (1 − máscara) + copia × máscara, con la intensidad del trazo.
    expect(
      timeline.filter(
        (step) => step === "target:drawImage" || step === "buffer:revealBlurred"
      )
    ).toEqual(["target:drawImage", "buffer:revealBlurred", "target:drawImage"]);
    const [erase, add] = draws(target);
    expect(erase).toMatchObject({ blend: "destination-out", alpha: 0.6 });
    expect(add).toMatchObject({ blend: "lighter", alpha: 0.6 });
    expect(erase.args[0]).toBe(scratch);
    expect(add.args[0]).toBe(scratch);
    // El búfer acaba siendo la copia desenfocada recortada con la máscara.
    expect(buffer.calls.at(-1)).toMatchObject({
      op: "revealBlurred",
      args: [fakes.blurred],
    });
    // El contexto del destino queda como estaba.
    expect(target.globalAlpha).toBe(1);
    expect(target.globalCompositeOperation).toBe("source-over");
  });

  it("la copia se saca antes de tocar la capa", () => {
    const target = createContext("target");
    vi.mocked(blurLayers).mockImplementationOnce(() => {
      expect(target.calls).toEqual([]);
      return fakes.blurred as unknown as HTMLCanvasElement;
    });
    paintStroke(asCtx(target), stroke("blur", 1), createScratch().scratch);
    expect(draws(target)).toHaveLength(2);
  });

  it("acepta otra intensidad (la de las vistas previas)", () => {
    paintStroke(
      asCtx(createContext("target")),
      stroke("blur", 1),
      createScratch().scratch,
      { blurAmount: 0.06 }
    );
    expect(vi.mocked(blurLayers).mock.calls[0][2]).toMatchObject({
      amount: 0.06,
    });
  });

  it("sin búfer no hay máscara: no toca la capa", () => {
    const target = createContext("target");
    paintStroke(asCtx(target), stroke("blur", 1), null);
    expect(target.calls).toEqual([]);
  });

  it("los demás pinceles no desenfocan nada", () => {
    for (const brush of ["pen", "airbrush", "eraserSoft"] as const) {
      paintStroke(
        asCtx(createContext("target")),
        stroke(brush, 0.5),
        createScratch().scratch
      );
    }
    expect(blurLayers).not.toHaveBeenCalled();
  });
});

describe("paintBlurMask (máscara del desenfoque del fondo)", () => {
  it("el desenfoque rellena la máscara y el borrador la vacía, sin desenfocar nada", () => {
    const filled = createContext("target");
    paintBlurMask(asCtx(filled), stroke("blur", 1), createScratch().scratch);
    expect(filled.calls.length).toBeGreaterThan(0);
    expect(filled.calls.every((c) => c.blend === "source-over")).toBe(true);

    const erased = createContext("target");
    paintBlurMask(
      asCtx(erased),
      stroke("eraserHard", 1),
      createScratch().scratch
    );
    expect(erased.calls.length).toBeGreaterThan(0);
    expect(erased.calls.every((c) => c.blend === "destination-out")).toBe(true);
    expect(blurLayers).not.toHaveBeenCalled();
  });

  it("con opacidad, la forma se compone una vez con la intensidad del trazo", () => {
    const target = createContext("target");
    const { scratch } = createScratch();
    paintBlurMask(asCtx(target), stroke("blur", 0.4), scratch);
    const composites = draws(target);
    expect(composites).toHaveLength(1);
    expect(composites[0]).toMatchObject({ alpha: 0.4, blend: "source-over" });
    expect(composites[0].args[0]).toBe(scratch);
  });
});

describe("pincel de formas", () => {
  /** Las puntas (falsas) que se estamparon, en orden. */
  const stampedTips = (shape?: BrushStroke["shape"]) => {
    const target = createContext("target");
    const points = [
      { x: 0, y: 0, pressure: 0.5 },
      { x: 400, y: 0, pressure: 0.5 },
    ];
    paintStroke(
      asCtx(target),
      { ...stroke("shapes", 1), shape, points },
      createScratch().scratch
    );
    return target.calls
      .filter((c) => c.op === "drawImage")
      .map((c) => (c.args[0] as { tip: unknown }).tip);
  };

  it("estampa la punta de la figura del trazo", () => {
    const tips = stampedTips("triangle");
    expect(tips.length).toBeGreaterThan(5);
    for (const tip of tips) {
      expect(tip).toEqual({ shape: "stamp", figure: "triangle" });
    }
  });

  it("sin figura (trazos antiguos) estampa círculos", () => {
    expect(stampedTips()[0]).toEqual({ shape: "stamp", figure: "circle" });
  });

  it("la mezcla cambia de punta de un sello a otro", () => {
    const figures = new Set(
      stampedTips("mix").map((tip) => (tip as { figure: string }).figure)
    );
    expect(figures.size).toBeGreaterThan(1);
  });
});

describe("neón", () => {
  const neon = BRUSH_PRESETS.neon as DabPreset;
  const { core, landing } =
    neon.tip.shape === "glow" ? neon.tip : { core: 0, landing: 0 };
  const s = stroke("neon", 1);
  /** Sellos en línea, tan juntos como los pone el preset. */
  const dabs: Dab[] = Array.from({ length: 14 }, (_, i) => ({
    x: 100 + i * neon.spacing * 44,
    y: 50,
    size: 44,
    alpha: neon.flow,
    angle: 0,
    pressure: 1,
    heading: 0,
    isFirst: i === 0,
    seed: i,
  }));

  /** Cada cosa estampada: si es núcleo o halo y sobre qué sello (por su x). */
  const stamps = (ctx: ReturnType<typeof createContext>) =>
    draws(ctx)
      .filter(isStamp)
      .map(({ alpha, blend, args }) => {
        const [image, x, , size] = args as [
          { tip: { hardness: number }; color: { r: number } },
          number,
          number,
          number,
        ];
        const isCore = image.tip.hardness > 0;
        return {
          isCore,
          dab: dabs.findIndex((dab) => Math.abs(dab.x - (x + size / 2)) < 0.01),
          white: image.color.r === 255,
          alpha,
          size,
          isUnder: blend === "destination-over",
        };
      });

  it("el halo es del color del trazo y el núcleo, blanco, opaco y más fino", () => {
    const ctx = createContext("target");
    drawDabs(asCtx(ctx), s, neon, dabs.slice(1, 2));
    expect(stamps(ctx)).toEqual([
      {
        isCore: false,
        dab: 1,
        white: false,
        alpha: neon.flow,
        size: 44,
        isUnder: false,
      },
      {
        isCore: true,
        dab: 1,
        white: true,
        alpha: 1,
        size: 44 * core,
        isUnder: false,
      },
    ]);
  });

  it("el halo del primer sello brilla más: un toque también se ve", () => {
    const ctx = createContext("target");
    drawDabs(asCtx(ctx), s, neon, dabs.slice(0, 1));
    expect(stamps(ctx)[0]).toMatchObject({ isCore: false, alpha: landing });
    expect(landing).toBeGreaterThan(neon.flow);
  });

  it("de una vez, todos los núcleos van encima de todos los halos", () => {
    const ctx = createContext("target");
    drawDabs(asCtx(ctx), s, neon, dabs);
    const all = stamps(ctx);
    const inOrder = dabs.map((_, i) => i);
    expect(all.slice(0, dabs.length).every(({ isCore }) => !isCore)).toBe(true);
    expect(all.slice(dabs.length).every(({ isCore }) => isCore)).toBe(true);
    expect(all.map(({ dab }) => dab)).toEqual([...inOrder, ...inOrder]);
  });

  it("en curso, el halo de los sellos nuevos va por debajo de lo que ya hay", () => {
    const live = createContext("live");
    const points = Array.from({ length: 30 }, (_, i) => ({
      x: 20 + i * 6,
      y: 40,
      pressure: 0.5,
    }));
    const renderer = createLiveRenderer(asCtx(live), { ...s, points: [] });
    renderer.update(points.slice(0, 15), []);
    renderer.update(points.slice(15), []);
    const all = stamps(live);
    const cores = all.filter(({ isCore }) => isCore);
    expect(cores.length).toBeGreaterThan(20);
    expect(all.length).toBe(cores.length * 2);
    expect(all.every(({ isCore, isUnder }) => isUnder === !isCore)).toBe(true);
  });
});

describe("createLiveRenderer", () => {
  it("tinta: borra y vuelve a pintar solo lo que cambia, cerca de la punta", () => {
    const live = createContext("live", 4000, 200);
    const renderer = createLiveRenderer(asCtx(live), stroke("marker", 1));
    const line = Array.from({ length: 300 }, (_, i) => ({
      x: i * 10,
      y: 100,
      pressure: 0.5,
    }));
    renderer.update(line.slice(0, 290), []);
    const firstCalls = live.calls.length;
    renderer.update(line.slice(290), []);
    const [clear, ...fills] = live.calls.slice(firstCalls);
    expect(clear.op).toBe("clearRect");
    const [x, , width] = clear.args as number[];
    expect(x).toBeGreaterThan(1500);
    expect(x + width).toBeGreaterThan(2990);
    expect(fills.length).toBeGreaterThan(0);
    expect(fills.every((c) => c.op === "fill")).toBe(true);
  });

  it("sellos: estampa los nuevos una sola vez, y el final provisional se quita con la siguiente tanda", () => {
    const live = createContext("live", 400, 200);
    const s = stroke("airbrush", 1);
    const [start, middle] = s.points;
    const pointer = { x: 100, y: 40, pressure: 0.5 };
    const renderer = createLiveRenderer(asCtx(live), s);
    /** Hasta dónde llega lo estampado en `calls`. */
    const reach = (calls: typeof live.calls) =>
      Math.max(...calls.filter(isStamp).map(({ args }) => args[1] as number));
    const update = (...args: Parameters<typeof renderer.update>) => {
      const before = live.calls.length;
      renderer.update(...args);
      return live.calls.slice(before);
    };

    const first = update([start, middle], [pointer]);
    // Llega al puntero (el sello, de 10 px, va centrado en él), y antes de
    // pintar el final se guarda lo que hay debajo.
    expect(first.every(isStamp)).toBe(true);
    expect(reach(first)).toBeGreaterThan(pointer.x - 6);
    const under = fakes.canvases[0].ctx as ReturnType<typeof createContext>;
    const [image, ...area] = draws(under)[0].args as [unknown, ...number[]];
    expect(image).toBe(live.canvas);

    // Al seguir, primero se deja como estaba; después, los sellos nuevos.
    const [x, y, width, height] = area;
    const [clear, restore, ...rest] = update([], []);
    expect(clear).toMatchObject({ op: "clearRect", args: area.slice(0, 4) });
    expect(restore.args[0]).toBe(under.canvas);
    expect(restore.args.slice(1)).toEqual([
      ...[0, 0, width, height],
      ...[x, y, width, height],
    ]);
    // Sin nada más que añadir: acaba en el último punto, no en el puntero.
    expect(rest.every(isStamp)).toBe(true);
    expect(reach(rest)).toBeLessThan(middle.x + 1);
  });

  it("desenfoque: los sellos nuevos revelan la copia ya desenfocada, sin desenfocar nada", () => {
    // Lienzo de 400 × 200 y copia de 100 × 50: cuatro veces más pequeña.
    const live = createContext("live", 400, 200);
    const s = stroke("blur", 1);
    const renderer = createLiveRenderer(asCtx(live), s, {
      blurred: fakes.blurred as unknown as HTMLCanvasElement,
    });
    renderer.update(s.points, []);

    // En el lienzo solo se pegan recuadros: el de los sellos nuevos y, encima,
    // el del final provisional del trazo.
    expect(live.calls.map((c) => c.op)).toEqual(["drawImage", "drawImage"]);
    const [batch] = fakes.canvases;
    const [image, sx, sy, sw, sh, dx, dy, dw, dh] = live.calls[0].args as [
      unknown,
      ...number[],
    ];
    expect(image).toBe(batch);
    expect([sx, sy]).toEqual([0, 0]);
    expect([dw, dh]).toEqual([sw, sh]);
    expect(dx).toBeGreaterThanOrEqual(0);
    expect(dx + dw).toBeLessThanOrEqual(400);
    expect(dw).toBeLessThan(100);

    // En el recuadro: primero los sellos (la máscara) y después la misma
    // zona de la copia, que solo se queda donde hay máscara.
    const pasted = draws(batch.ctx as ReturnType<typeof createContext>);
    const revealed = pasted.findIndex((c) => c.blend === "source-in");
    const steps = pasted.slice(0, revealed + 1);
    expect(steps.length).toBeGreaterThan(1);
    expect(steps.slice(0, -1).every((c) => c.blend === "source-over")).toBe(
      true
    );
    const reveal = steps.at(-1);
    expect(reveal?.blend).toBe("source-in");
    expect(reveal?.args).toEqual([
      fakes.blurred,
      dx / 4,
      dy / 4,
      dw / 4,
      dh / 4,
      0,
      0,
      dw,
      dh,
    ]);
    expect(blurLayers).not.toHaveBeenCalled();
  });

  it("desenfoque sin copia: no pinta nada (el trazo se guarda igual)", () => {
    const live = createContext("live");
    const s = stroke("blur", 1);
    const renderer = createLiveRenderer(asCtx(live), s);
    renderer.update(s.points, []);
    expect(live.calls).toEqual([]);
    expect(fakes.canvases).toEqual([]);
  });
});

describe("relleno (botón «Rellenar»)", () => {
  const fill = (brush: BrushStroke["brush"], opacity: number): BrushStroke => ({
    ...stroke(brush, opacity),
    isFill: true,
    points: [],
  });
  const fillRects = (ctx: ReturnType<typeof createContext>) =>
    ctx.calls.filter((call) => call.op === "fillRect");

  it("cubre todo el canvas con el color del trazo, sin la escala del documento", () => {
    const target = createContext("target", 300, 200);
    paintStroke(asCtx(target), fill("pen", 1), createScratch().scratch);

    expect(target.calls.map((c) => c.op)).toEqual(["setTransform", "fillRect"]);
    expect(target.calls[0].args).toEqual([1, 0, 0, 1, 0, 0]);
    expect(target.calls[1].args).toEqual(["rgb(10, 20, 30)", 0, 0, 300, 200]);
  });

  it("con opacidad, se compone una vez con la del pincel", () => {
    const target = createContext("target", 300, 200);
    const { buffer, scratch } = createScratch();
    paintStroke(asCtx(target), fill("marker", 0.4), scratch);

    expect(fillRects(buffer)).toHaveLength(1);
    expect(draws(target)).toEqual([
      expect.objectContaining({ alpha: 0.4, args: [scratch, 0, 0] }),
    ]);
  });

  it("con el desenfoque, desenfoca la capa entera y llena la máscara del fondo", () => {
    const target = createContext("target");
    const { buffer, scratch } = createScratch();
    paintStroke(asCtx(target), fill("blur", 1), scratch);
    // La máscara (el búfer) es todo el lienzo.
    expect(fillRects(buffer)).toHaveLength(1);
    expect(draws(target)).toHaveLength(2);

    const mask = createContext("mask", 300, 200);
    paintBlurMask(asCtx(mask), fill("blur", 1), createScratch().scratch);
    expect(fillRects(mask)[0].args).toEqual([
      "rgb(10, 20, 30)",
      0,
      0,
      300,
      200,
    ]);
  });
});
