import type { BrushStroke } from "./brushStroke";
import { createDabState, forkDabState, planDabs, type Dab } from "./dabEngine";
import { createDabLiveRenderer } from "./dabLiveRenderer";
import { drawDabs } from "./dabRenderer";
import {
  createGrainGrid,
  toDeviceDab,
  type GrainGrid,
  type ScaleTranslate,
} from "./grainDabs";
import { getDocumentPaper, getPreviewPaper } from "./grainPapers";
import {
  canPaintGrain,
  paintGrainTile,
  type GrainStyle,
  type WatercolorStyle,
} from "./grainWebGl";
import type { LiveRenderer } from "./liveRenderer";
import { PAPER_SIZE } from "./paperGrain";
import type { DabPreset, GrainPreset, WatercolorLook } from "./presets";
import { createRandom } from "./random";

/**
 * El nivel de mipmap con que se lee el papel si un grano mide `grainPixels`
 * píxeles: si mide menos de uno, suavizado (el mismo que elegiría la GPU).
 */
const paperLodFor = (grainPixels: number) =>
  Math.max(0, -Math.log2(grainPixels));

/**
 * Las manchas de la acuarela y las ondas de su borde van fijas al documento
 * y miden en proporción al pincel: salen igual en el lienzo y al exportar.
 * Cada trazo lee los dos ruidos desde otro sitio, sacado de su semilla.
 */
const createWatercolorStyle = (
  stroke: BrushStroke,
  look: WatercolorLook,
  { a, d }: ScaleTranslate
): WatercolorStyle => {
  const random = createRandom(stroke.seed);
  const blotch = look.mottleSize * stroke.size;
  const wave = look.edgeWaveSize * stroke.size;
  // Lejos del origen del ruido: así sus casillas son siempre positivas.
  const farShift = () =>
    [1000 + 1000 * random(), 1000 + 1000 * random()] as const;
  return {
    look,
    mottleScale: [1 / (a * blotch), 1 / (d * blotch)],
    mottleShift: farShift(),
    edgeWaveScale: [1 / (a * wave), 1 / (d * wave)],
    edgeWaveShift: farShift(),
  };
};

/**
 * Cómo se pinta el trazo con la transformación `transform` del destino: su
 * color, el papel (fijo al documento) y la punta.
 *
 * El papel del documento (`getDocumentPaper`) se lee con el detalle que
 * tiene en el lienzo, que pinta los trazos a un píxel por unidad
 * (`paperLod`). Así, al exportar a más resolución el trazo sale igual de
 * denso que en el lienzo: un papel más nítido tiene más huecos.
 *
 * Las vistas previas (`isPreview`) son una miniatura del trazo: pintan un
 * grano por píxel del destino, con todo su detalle (con el grano del
 * documento se verían a manchas), y con el papel que haya
 * (`getPreviewPaper`).
 *
 * Sin papel (el Aerógrafo), dónde y cómo se lee no cuenta. Lleva a cambio un
 * ruido de medio nivel de los 256 del lienzo (`dither`), ya con la opacidad
 * del trazo: se le aplica al componerlo, y es entonces cuando se redondea.
 */
const createGrainStyle = (
  stroke: BrushStroke,
  preset: GrainPreset,
  transform: ScaleTranslate,
  isPreview = false
): GrainStyle => {
  const { a, d, e, f } = transform;
  const { paper } = preset;
  const grainSize = isPreview || !paper ? 1 / a : paper.scale;
  const getPaper = isPreview ? getPreviewPaper : getDocumentPaper;
  return {
    color: [stroke.color.r / 255, stroke.color.g / 255, stroke.color.b / 255],
    paper: paper && getPaper(paper.name),
    paperOffset: [e, f],
    paperScale: [
      1 / (a * grainSize * PAPER_SIZE),
      1 / (d * grainSize * PAPER_SIZE),
    ],
    paperLod: isPreview ? 0 : paperLodFor(grainSize),
    softness: paper?.softness ?? 0,
    tip: preset.tip,
    dither: paper ? 0 : 1 / (255 * stroke.opacity),
    ditherSeed: createRandom(stroke.seed)() * 100,
    watercolor:
      preset.watercolor &&
      createWatercolorStyle(stroke, preset.watercolor, transform),
  };
};

/** Si el trazo se puede pintar con WebGL (con lo de la acuarela, si lo es). */
const canPaint = (preset: GrainPreset) =>
  canPaintGrain(preset.watercolor !== undefined);

/** Lo que deja cada sello sin WebGL: con un espaciado tan junto se acumulan muchos. */
const FALLBACK_FLOW = 0.08;

/**
 * Sin WebGL 2 (muy raro), el trazo se pinta con sellos suaves del motor de
 * sellos: se puede dibujar, aunque sin el grano del papel.
 */
const toFallbackPreset = (preset: GrainPreset): DabPreset => ({
  ...preset,
  engine: "dab",
  tip: { shape: "round", hardness: preset.tip.hardness },
  flow: FALLBACK_FLOW,
});

/**
 * Reparte por los trozos del destino los sellos de un trazo: los que se quedan
 * (`dabs`) y los de su final provisional (`ending`). `travelled` es lo que
 * mide el trazo con todos: el primero depende de eso (`toDeviceDab`), así que
 * se corrige según avanza. Por tandas deja lo mismo que de una vez.
 */
const createDabPlacer = (
  grid: GrainGrid,
  stroke: BrushStroke,
  preset: GrainPreset,
  transform: ScaleTranslate
) => {
  let first: Dab | null = null;
  let firstAmount = 0;
  return (dabs: readonly Dab[], ending: readonly Dab[], travelled: number) => {
    const toDevice = (dab: Dab) =>
      toDeviceDab(dab, stroke, preset, transform, travelled);
    for (const dab of dabs) {
      const placed = toDevice(dab);
      grid.add(placed);
      if (dab.isFirst) {
        first = dab;
        firstAmount = placed.amount;
      }
    }
    grid.replaceEnding(ending.map(toDevice));
    if (!first) return;
    const placed = toDevice(first);
    if (placed.amount === firstAmount) return;
    grid.replaceFirst(placed);
    firstAmount = placed.amount;
  };
};

/** Pinta lo que cambió en los trozos de `grid` (ver `paintGrainTile`). */
const paintChanges = (
  ctx: CanvasRenderingContext2D,
  grid: GrainGrid,
  style: GrainStyle,
  replace: boolean
) => {
  ctx.save();
  // Los trozos ya están en píxeles del destino.
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  for (const { tile, rect } of grid.takeChanges()) {
    paintGrainTile(ctx, tile, rect, style, replace);
  }
  ctx.restore();
};

/**
 * Pinta un trazo de grano entero en `ctx`, con la transformación de `ctx`
 * (la escala de la exportación, la densidad de la pantalla en las vistas
 * previas…) y con su opacidad y su modo de fusión.
 *
 * Va trozo a trozo (`GRAIN_TILE_SIDE`), solo los que toca el trazo: la tinta
 * de sus sellos se suma en la GPU, pasa a color y se copia. Así la memoria
 * no crece con la resolución de la exportación.
 */
export const renderGrainStroke = (
  ctx: CanvasRenderingContext2D,
  stroke: BrushStroke,
  preset: GrainPreset,
  isPreview?: boolean
) => {
  const state = createDabState(stroke);
  const dabs = planDabs(stroke, preset, state, stroke.points, true);
  if (!dabs.length) return;
  if (!canPaint(preset)) {
    drawDabs(ctx, stroke, toFallbackPreset(preset), dabs);
    return;
  }
  const transform = ctx.getTransform();
  const grid = createGrainGrid(ctx.canvas);
  createDabPlacer(grid, stroke, preset, transform)(dabs, [], state.distance);
  paintChanges(
    ctx,
    grid,
    createGrainStyle(stroke, preset, transform, isPreview),
    false
  );
};

/**
 * Trazo de grano en curso: guarda sus sellos repartidos por trozos y, con
 * cada tanda, vuelve a pintar solo la parte de cada trozo que cambia: la que
 * tocan los nuevos y los del final provisional (con todos los sellos del
 * trozo). Queda idéntico a pintarlo de una vez al soltar
 * (`renderGrainStroke`): la tinta se suma en el mismo orden.
 */
export const createGrainLiveRenderer = (
  ctx: CanvasRenderingContext2D,
  stroke: BrushStroke,
  preset: GrainPreset
): LiveRenderer => {
  if (!canPaint(preset)) {
    const fallback = toFallbackPreset(preset);
    return createDabLiveRenderer(ctx, stroke, fallback, (dabs) =>
      drawDabs(ctx, stroke, fallback, dabs, true)
    );
  }

  const state = createDabState(stroke);
  const transform = ctx.getTransform();
  const grid = createGrainGrid(ctx.canvas);
  const placeDabs = createDabPlacer(grid, stroke, preset, transform);
  const style = createGrainStyle(stroke, preset, transform);
  return {
    update(points, tail) {
      const dabs = planDabs(stroke, preset, state, points, false);
      // Con una copia del estado: después puede seguir el trazo.
      const end = forkDabState(state);
      const ending = planDabs(stroke, preset, end, tail, true);
      placeDabs(dabs, ending, end.distance);
      paintChanges(ctx, grid, style, true);
    },
  };
};
