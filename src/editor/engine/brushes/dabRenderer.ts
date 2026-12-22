import type { BrushStroke } from "./brushStroke";
import type { Dab } from "./dabEngine";
import {
  STAMP_FIGURES,
  type DabPreset,
  type StampFigure,
  type TipShape,
} from "./presets";
import { SPATTER_VARIANTS } from "./spatterTip";
import { getTip, tipDrawScale, tipSide, type BitmapTip } from "./tips";

/** Escala actual del contexto (1 en pantalla, mayor al exportar). */
const contextScale = (ctx: CanvasRenderingContext2D) => {
  const transform = ctx.getTransform?.();
  return transform ? Math.hypot(transform.a, transform.b) : 1;
};

/**
 * Figura de un sello del pincel de formas. En "mix" sale de la semilla del
 * sello: el trazo se repinta siempre con las mismas figuras.
 */
export const stampFigure = (
  stroke: Pick<BrushStroke, "shape">,
  dab: Pick<Dab, "seed">
): StampFigure => {
  const shape = stroke.shape ?? "circle";
  return shape === "mix"
    ? STAMP_FIGURES[dab.seed % STAMP_FIGURES.length]
    : shape;
};

/** Las puntas que se estampan tal cual (el neón estampa dos en cada sello). */
type StampedTip = Exclude<TipShape, { shape: "glow" }>;

/**
 * La imagen de la punta para un sello. Si varía de uno a otro, sale de la
 * semilla del sello: el trazo se repinta siempre igual.
 */
const bitmapTipOf = (
  tip: StampedTip,
  stroke: BrushStroke,
  dab: Dab
): BitmapTip => {
  if (tip.shape === "stamp") {
    return { shape: "stamp", figure: stampFigure(stroke, dab) };
  }
  if (tip.shape === "spatter") {
    const variant = dab.seed % SPATTER_VARIANTS;
    return { shape: "spatter", size: stroke.size, variant };
  }
  return tip;
};

const drawBitmapDabs = (
  ctx: CanvasRenderingContext2D,
  stroke: BrushStroke,
  tipShape: StampedTip,
  dabs: readonly Dab[],
  baseAlpha: number
) => {
  const scale = contextScale(ctx);
  const drawScale = tipDrawScale(tipShape);
  let tip: BitmapTip | null = null;
  let side = 0;
  let image: HTMLCanvasElement | null = null;
  for (const dab of dabs) {
    const size = dab.size * drawScale;
    const neededTip = bitmapTipOf(tipShape, stroke, dab);
    const neededSide = tipSide(tipShape, size * scale);
    if (!image || neededTip !== tip || neededSide !== side) {
      tip = neededTip;
      side = neededSide;
      image = getTip(tip, stroke.color, side);
    }
    const half = size / 2;
    ctx.globalAlpha = baseAlpha * dab.alpha;
    if (dab.angle) {
      ctx.save();
      ctx.translate(dab.x, dab.y);
      ctx.rotate(dab.angle);
      ctx.drawImage(image, -half, -half, size, size);
      ctx.restore();
    } else {
      ctx.drawImage(image, dab.x - half, dab.y - half, size, size);
    }
  }
};

const WHITE = { r: 255, g: 255, b: 255, a: 1 };
/** Puntas del neón: el halo se difumina del todo; el núcleo, solo el borde. */
const GLOW_HALO = { shape: "round", hardness: 0 } as const;
const GLOW_CORE = { shape: "round", hardness: 0.7 } as const;

/**
 * Neón: cada sello es un halo del color del trazo y un núcleo blanco. Los
 * núcleos van encima de todos los halos: el halo de un sello no tiñe el
 * núcleo de los anteriores, y donde el trazo se cruza los tubos se funden.
 *
 * En el trazo en curso, los halos nuevos se pintan por debajo de lo que ya
 * hay: queda igual que pintado de una vez.
 */
const drawGlowDabs = (
  ctx: CanvasRenderingContext2D,
  stroke: BrushStroke,
  { core, landing }: { core: number; landing: number },
  dabs: readonly Dab[],
  baseAlpha: number,
  isLive: boolean
) => {
  const halos = dabs.map((dab) =>
    dab.isFirst ? { ...dab, alpha: landing } : dab
  );
  ctx.save();
  if (isLive) ctx.globalCompositeOperation = "destination-over";
  drawBitmapDabs(ctx, stroke, GLOW_HALO, halos, baseAlpha);
  ctx.restore();
  const cores = dabs.map((dab) => ({
    ...dab,
    size: dab.size * core,
    alpha: 1,
  }));
  drawBitmapDabs(ctx, { ...stroke, color: WHITE }, GLOW_CORE, cores, baseAlpha);
};

/**
 * Estampa los sellos con la punta del preset (con el modo de fusión del
 * contexto). `isLive`: es el trazo en curso, que llega por partes a un canvas
 * donde no hay nada más.
 */
export const drawDabs = (
  ctx: CanvasRenderingContext2D,
  stroke: BrushStroke,
  preset: DabPreset,
  dabs: readonly Dab[],
  isLive = false
) => {
  if (!dabs.length) return;
  // La opacidad que ya tenga el contexto se respeta (multiplica la del sello).
  const baseAlpha = ctx.globalAlpha;
  const { tip } = preset;
  ctx.save();
  if (tip.shape === "glow") {
    drawGlowDabs(ctx, stroke, tip, dabs, baseAlpha, isLive);
  } else {
    drawBitmapDabs(ctx, stroke, tip, dabs, baseAlpha);
  }
  ctx.restore();
};
