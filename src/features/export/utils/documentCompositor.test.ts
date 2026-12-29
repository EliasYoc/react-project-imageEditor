import { beforeEach, describe, expect, it, vi, type Mock } from "vitest";
import { blurLayers } from "../../../editor/engine/brushes/blur";
import { paintFill } from "../../../editor/engine/fill/paintFill";
import type { EditorStore } from "../../../editor/store/editorStore";
import {
  createDocumentCompositor,
  type DrawBackground,
} from "./documentCompositor";
import { createElementsRenderer } from "./renderElements";

/**
 * jsdom no tiene canvas 2D: se usan canvas falsos que apuntan lo que se hace
 * en ellos, con el modo de fusión y la opacidad de cada paso (como en
 * backgroundBlur.test.ts).
 */
interface FakeCanvas {
  id: number;
  width: number;
  height: number;
  steps: string[];
  getContext: () => FakeContext;
}
interface FakeContext {
  canvas: FakeCanvas;
  globalAlpha: number;
  globalCompositeOperation: string;
  fillStyle: string;
  save: () => void;
  restore: () => void;
  scale: () => void;
  setTransform: () => void;
  clearRect: () => void;
  fillRect: () => void;
  drawImage: (source: { id?: number; name?: string }) => void;
}
interface FakeRenderer {
  /** Hay algún GIF. */
  isAnimated: boolean;
  seekTo: Mock<(seconds: number) => Promise<void>>;
  draw: Mock<() => unknown>;
  dispose: Mock<() => void>;
}

const fakes = vi.hoisted(() => ({
  canvases: [] as unknown[],
  blurred: { name: "fondo desenfocado" },
  elements: { name: "elementos" },
  /** La escena de los textos e imágenes (se crea en `beforeEach`). */
  renderer: null as unknown as FakeRenderer,
  layers: {
    paint: [] as { id: string }[],
    highlight: [] as { id: string }[],
    blur: [] as { id: string }[],
  },
  elementList: [] as object[],
}));

vi.mock("../../../lib/canvas", () => {
  const createCanvas = ({
    width,
    height,
  }: {
    width: number;
    height: number;
  }) => {
    const canvas: FakeCanvas = {
      id: fakes.canvases.length,
      width,
      height,
      steps: [],
      getContext: () => ctx,
    };
    const stack: [number, string][] = [];
    const ctx: FakeContext = {
      canvas,
      globalAlpha: 1,
      globalCompositeOperation: "source-over",
      fillStyle: "",
      save: () => stack.push([ctx.globalAlpha, ctx.globalCompositeOperation]),
      restore: () => {
        [ctx.globalAlpha, ctx.globalCompositeOperation] = stack.pop() ?? [
          1,
          "source-over",
        ];
      },
      scale: () => {},
      setTransform: () => {},
      clearRect: () => canvas.steps.push("clear"),
      fillRect: () => canvas.steps.push(`rect ${ctx.fillStyle}`),
      drawImage: (source) =>
        canvas.steps.push(
          `draw ${source.name ?? `canvas${source.id}`} ${ctx.globalCompositeOperation} ${ctx.globalAlpha}`
        ),
    };
    fakes.canvases.push(canvas);
    return canvas;
  };
  return {
    createCanvas,
    get2dContext: (canvas: FakeCanvas) => canvas.getContext(),
  };
});

vi.mock("../../../editor/engine/brushes/blur", () => ({
  blurLayers: vi.fn(() => fakes.blurred),
  revealBlurred: (ctx: FakeContext, blurred: { name: string }) =>
    ctx.canvas.steps.push(`reveal ${blurred.name}`),
}));

// Los trazos "pintan" apuntando su id.
vi.mock("../../../editor/engine/brushes/paint", () => ({
  paintBlurMask: (ctx: FakeContext, stroke: { id: string }) =>
    ctx.canvas.steps.push(`mask ${stroke.id}`),
  paintStroke: (ctx: FakeContext, stroke: { id: string }) =>
    ctx.canvas.steps.push(`stroke ${stroke.id}`),
}));

vi.mock("../../../editor/engine/fill/paintFill", () => ({
  paintFill: vi.fn((ctx: FakeContext) => ctx.canvas.steps.push("fill")),
}));

vi.mock("../../../editor/store/selectors", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../../editor/store/selectors")>()),
  selectStrokeLayers: () => fakes.layers,
  selectElements: () => fakes.elementList,
}));

vi.mock("./renderElements", () => ({
  createElementsRenderer: vi.fn(async () => fakes.renderer),
}));

const DOC = { width: 400, height: 300 };
const OUTPUT = { width: 800, height: 600 };

const stateWith = ({
  hasPhoto = true,
  hasVideo = false,
  fill = null,
}: {
  hasPhoto?: boolean;
  hasVideo?: boolean;
  fill?: string | object | null;
} = {}) =>
  ({
    canvasSize: DOC,
    photo: {
      source: hasPhoto ? { name: "foto" } : null,
      video: hasVideo ? { element: { name: "video" } } : null,
    },
    backdrop: { fill, opacity: 0.5, blend: "overlay" },
  }) as unknown as EditorStore;

const paintWhite = vi.fn<DrawBackground>((ctx) => {
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, 1, 1);
});

const canvasAt = (index: number) => fakes.canvases[index] as FakeCanvas;
const steps = (canvas: unknown) => (canvas as FakeCanvas).steps;

beforeEach(() => {
  fakes.canvases.length = 0;
  fakes.layers = { paint: [], highlight: [], blur: [] };
  fakes.elementList = [];
  vi.mocked(blurLayers).mockClear();
  vi.mocked(paintFill).mockClear();
  vi.mocked(createElementsRenderer).mockClear();
  fakes.renderer = {
    isAnimated: false,
    seekTo: vi.fn(async () => {}),
    draw: vi.fn(() => fakes.elements),
    dispose: vi.fn(),
  };
  paintWhite.mockClear();
});

describe("createDocumentCompositor", () => {
  it("un documento vacío solo pinta el fondo", async () => {
    const compositor = await createDocumentCompositor(
      stateWith({ hasPhoto: false }),
      OUTPUT
    );
    const result = await compositor.render(paintWhite, 0);

    // Solo el resultado y el búfer de trazo: ninguna capa.
    expect(fakes.canvases).toHaveLength(2);
    expect(result).toMatchObject(OUTPUT);
    expect(steps(result)).toEqual(["rect white"]);
    expect(paintWhite.mock.calls[0][1]).toEqual(OUTPUT);
    expect(blurLayers).not.toHaveBeenCalled();
    expect(createElementsRenderer).not.toHaveBeenCalled();
  });

  it("compone las capas en el orden del lienzo", async () => {
    fakes.layers = {
      paint: [{ id: "p" }],
      highlight: [{ id: "h" }],
      blur: [{ id: "b" }],
    };
    fakes.elementList = [{ id: "texto" }];
    const compositor = await createDocumentCompositor(
      stateWith({ fill: "red" }),
      OUTPUT
    );
    const [, scratch, fill, mask, highlight, overlay] =
      fakes.canvases as FakeCanvas[];
    expect(steps(fill)).toEqual(["fill"]);
    expect(steps(mask)).toEqual(["mask b"]);
    expect(steps(highlight)).toEqual(["stroke h"]);
    // Pintura y elementos comparten capa: los elementos van encima.
    expect(steps(overlay)).toEqual([
      "stroke p",
      "draw elementos source-over 1",
    ]);
    expect(vi.mocked(createElementsRenderer).mock.calls[0]).toEqual([
      fakes.elementList,
      DOC,
      OUTPUT,
      // Sin audio, no hay tarjeta de la canción que pintar.
      null,
      // La notificación de cada segundo.
      expect.any(Function),
      // Lo que desenfocan las cajas con «Fondo desenfocado».
      expect.objectContaining({ invalidate: expect.any(Function) }),
      // En un video, los filtros de los textos se mueven.
      false,
    ]);

    const result = await compositor.render(paintWhite, 0);
    expect(steps(result)).toEqual([
      "rect white",
      `draw canvas${fill.id} overlay 0.5`,
      `draw canvas${scratch.id} source-over 1`,
      `draw canvas${highlight.id} multiply 1`,
      `draw canvas${overlay.id} source-over 1`,
    ]);
    // El desenfoque sale del fondo con su capa de color, sin lo de encima.
    expect(vi.mocked(blurLayers).mock.calls[0].slice(0, 2)).toEqual([
      [{ image: result }],
      OUTPUT,
    ]);
    expect(steps(scratch)).toEqual([
      "clear",
      `draw canvas${mask.id} source-over 1`,
      "reveal fondo desenfocado",
    ]);
  });

  it("lo fijo se pinta una vez; cada fotograma repite solo lo que depende del fondo", async () => {
    fakes.layers = {
      paint: [{ id: "p" }],
      highlight: [{ id: "h" }],
      blur: [{ id: "b" }],
    };
    fakes.elementList = [{ id: "texto" }];
    const compositor = await createDocumentCompositor(
      stateWith({ fill: "red" }),
      OUTPUT
    );
    const created = fakes.canvases.length;
    const [, , fill, mask, highlight, overlay] = fakes.canvases as FakeCanvas[];
    const fixed = [fill, mask, highlight, overlay].map((canvas) => [
      ...canvas.steps,
    ]);

    const first = await compositor.render(paintWhite, 0);
    const second = await compositor.render(paintWhite, 0);

    // El mismo canvas, sin crear ninguno más ni repintar las capas.
    expect(second).toBe(first);
    expect(fakes.canvases).toHaveLength(created);
    expect(
      [fill, mask, highlight, overlay].map((canvas) => canvas.steps)
    ).toEqual(fixed);
    expect(paintFill).toHaveBeenCalledTimes(1);
    // Sin GIFs, los elementos se pintan una vez y su escena se suelta.
    expect(fakes.renderer.draw).toHaveBeenCalledTimes(1);
    expect(fakes.renderer.dispose).toHaveBeenCalledTimes(1);

    // Por fotograma: el fondo y su desenfoque, reutilizando la copia.
    expect(paintWhite).toHaveBeenCalledTimes(2);
    expect(blurLayers).toHaveBeenCalledTimes(2);
    expect(vi.mocked(blurLayers).mock.calls[1][2]).toEqual({
      into: fakes.blurred,
    });
    expect(steps(first)).toHaveLength(10);
  });

  it("unas manchas animadas se repintan en cada fotograma, en su momento y debajo de todo", async () => {
    const animatedMesh = {
      kind: "mesh",
      mesh: { motion: { isAnimated: true } },
    };
    fakes.layers.paint = [{ id: "p" }];
    const compositor = await createDocumentCompositor(
      stateWith({ fill: animatedMesh }),
      OUTPUT
    );
    const fill = canvasAt(2);
    // Todavía no: se pinta en cada fotograma.
    expect(paintFill).not.toHaveBeenCalled();

    await compositor.render(paintWhite, 1.5);
    const output = await compositor.render(paintWhite, 4);

    expect(vi.mocked(paintFill).mock.calls.map((call) => call[3])).toEqual([
      1.5, 4,
    ]);
    expect(vi.mocked(paintFill).mock.calls[1][2]).toEqual(OUTPUT);
    // Se borra antes de repintar (el color base puede ser transparente).
    expect(steps(fill)).toEqual(["clear", "fill", "clear", "fill"]);
    expect(steps(output).slice(-2)).toEqual([
      `draw canvas${fill.id} overlay 0.5`,
      `draw canvas${canvasAt(3).id} source-over 1`,
    ]);
  });

  it("sin foto, la capa de color se pinta en modo normal", async () => {
    const compositor = await createDocumentCompositor(
      stateWith({ hasPhoto: false, fill: "red" }),
      OUTPUT
    );
    const result = await compositor.render(paintWhite, 0);
    expect(steps(result)).toEqual([
      "rect white",
      `draw canvas${canvasAt(2).id} source-over 0.5`,
    ]);
  });

  it("un color liso se pinta directamente sobre el fondo, sin una capa propia", async () => {
    const color = { kind: "color", color: { r: 255, g: 0, b: 0, a: 1 } };
    const compositor = await createDocumentCompositor(
      stateWith({ fill: color }),
      OUTPUT
    );
    vi.mocked(paintFill).mockImplementationOnce((ctx) => {
      steps(ctx.canvas).push(
        `color ${ctx.globalCompositeOperation} ${ctx.globalAlpha}`
      );
    });
    const result = await compositor.render(paintWhite, 0);

    // Solo el resultado y el búfer de trazo.
    expect(fakes.canvases).toHaveLength(2);
    expect(steps(result)).toEqual(["rect white", "color overlay 0.5"]);
  });

  it("sobre un video, la capa de color se funde como sobre una foto", async () => {
    const compositor = await createDocumentCompositor(
      stateWith({ hasPhoto: false, hasVideo: true, fill: "red" }),
      OUTPUT
    );
    expect(steps(await compositor.render(paintWhite, 0))).toEqual([
      "rect white",
      `draw canvas${canvasAt(2).id} overlay 0.5`,
    ]);
  });

  it("con GIFs, los elementos se pintan en cada fotograma, en su momento y encima de la pintura", async () => {
    fakes.layers = { paint: [{ id: "p" }], highlight: [], blur: [] };
    fakes.elementList = [{ id: "gif" }];
    fakes.renderer.isAnimated = true;
    const compositor = await createDocumentCompositor(stateWith(), OUTPUT);
    const overlay = canvasAt(2);
    // La pintura sigue pintándose una vez; los elementos ya no van en ella.
    expect(steps(overlay)).toEqual(["stroke p"]);
    expect(fakes.renderer.draw).not.toHaveBeenCalled();

    const result = await compositor.render(paintWhite, 1.5);
    await compositor.render(paintWhite, 2);
    expect(fakes.renderer.seekTo.mock.calls).toEqual([[1.5], [2]]);
    expect(fakes.renderer.draw).toHaveBeenCalledTimes(2);
    expect(steps(result).slice(-3)).toEqual([
      "rect white",
      `draw canvas${overlay.id} source-over 1`,
      "draw elementos source-over 1",
    ]);

    // La escena se guarda entre fotogramas y se suelta al terminar.
    expect(fakes.renderer.dispose).not.toHaveBeenCalled();
    compositor.dispose();
    expect(fakes.renderer.dispose).toHaveBeenCalledTimes(1);
  });

  it("con «Fondo desenfocado», los elementos se pintan en cada fotograma, con lo de debajo ya compuesto", async () => {
    fakes.layers = { paint: [{ id: "p" }], highlight: [], blur: [] };
    fakes.elementList = [
      {
        whatTask: "text",
        background: { isEnabled: true, isBlurred: true, color: { a: 0.5 } },
      },
    ];
    const compositor = await createDocumentCompositor(stateWith(), OUTPUT);
    const overlay = canvasAt(2);
    const composedBefore: string[][] = [];
    fakes.renderer.draw.mockImplementation(() => {
      composedBefore.push([...canvasAt(0).steps]);
      return fakes.elements;
    });

    const result = await compositor.render(paintWhite, 0);
    expect(composedBefore).toEqual([
      ["rect white", `draw canvas${overlay.id} source-over 1`],
    ]);
    expect(steps(result).at(-1)).toBe("draw elementos source-over 1");
    await compositor.render(paintWhite, 0.5);
    expect(fakes.renderer.draw).toHaveBeenCalledTimes(2);
  });

  it("los textos e imágenes van en su capa aunque no haya pintura", async () => {
    fakes.elementList = [{ id: "texto" }];
    const compositor = await createDocumentCompositor(stateWith(), OUTPUT);
    const overlay = canvasAt(2);
    expect(steps(overlay)).toEqual(["draw elementos source-over 1"]);
    expect(steps(await compositor.render(paintWhite, 0))).toEqual([
      "rect white",
      `draw canvas${overlay.id} source-over 1`,
    ]);
  });
});
