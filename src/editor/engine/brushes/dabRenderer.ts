import type { BrushStroke } from "./brushStroke";
import type { Dab } from "./dabEngine";
import {
  STAMP_FIGURES,
  type DabPreset,
  type StampFigure,
  type TipShape,
} from "./presets";
import { createRandom } from "./random";
import { getTip, tipBucket, tipDrawScale } from "./tips";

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

const drawBitmapDabs = (
  ctx: CanvasRenderingContext2D,
  stroke: BrushStroke,
  tipShape: Exclude<TipShape, { shape: "particles" } | { shape: "glow" }>,
  dabs: readonly Dab[],
  baseAlpha: number
) => {
  const scale = contextScale(ctx);
  const drawScale = tipDrawScale(tipShape);
  let bucket = 0;
  let figure: StampFigure | null = null;
  let tip: HTMLCanvasElement | null = null;
  for (const dab of dabs) {
    const size = dab.size * drawScale;
    const needed = tipBucket(size * scale);
    // Formas: la punta depende además de la figura de este sello.
    const needsFigure =
      tipShape.shape === "stamp" ? stampFigure(stroke, dab) : null;
    if (needed !== bucket || needsFigure !== figure || !tip) {
      bucket = needed;
      figure = needsFigure;
      tip = getTip(
        tipShape.shape === "stamp"
          ? { shape: "stamp", figure: stampFigure(stroke, dab) }
          : tipShape,
        stroke.color,
        bucket
      );
    }
    const half = size / 2;
    ctx.globalAlpha = baseAlpha * dab.alpha;
    if (dab.angle) {
      ctx.save();
      ctx.translate(dab.x, dab.y);
      ctx.rotate(dab.angle);
      ctx.drawImage(tip, -half, -half, size, size);
      ctx.restore();
    } else {
      ctx.drawImage(tip, dab.x - half, dab.y - half, size, size);
    }
  }
};

/** Spray: cada sello son puntos repartidos al azar dentro de su radio. */
const drawParticleDabs = (
  ctx: CanvasRenderingContext2D,
  stroke: BrushStroke,
  tip: { density: number; dotSize: number },
  dabs: readonly Dab[],
  baseAlpha: number
) => {
  const { r, g, b } = stroke.color;
  ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
  for (const dab of dabs) {
    const random = createRandom(dab.seed);
    const count = Math.max(3, Math.round(tip.density * dab.size * 0.5));
    const dot = Math.max(0.4, tip.dotSize * dab.size);
    ctx.globalAlpha = baseAlpha * dab.alpha;
    ctx.beginPath();
    for (let i = 0; i < count; i++) {
      // sqrt: reparto uniforme en el círculo (si no, se amontonan en el centro).
      const distance = (Math.sqrt(random()) * dab.size) / 2;
      const angle = random() * Math.PI * 2;
      const x = dab.x + Math.cos(angle) * distance;
      const y = dab.y + Math.sin(angle) * distance;
      ctx.moveTo(x + dot, y);
      ctx.arc(x, y, dot, 0, Math.PI * 2);
    }
    ctx.fill();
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
  if (tip.shape === "particles") {
    drawParticleDabs(ctx, stroke, tip, dabs, baseAlpha);
  } else if (tip.shape === "glow") {
    drawGlowDabs(ctx, stroke, tip, dabs, baseAlpha, isLive);
  } else {
    drawBitmapDabs(ctx, stroke, tip, dabs, baseAlpha);
  }
  ctx.restore();
};
