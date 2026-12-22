import type { Point, StrokePoint } from "../../model/types";
import type { PixelRect } from "../webgl/tiles";
import type { BrushStroke } from "./brushStroke";
import { createFlatTip } from "./flatTip";
import {
  createSpineState,
  extendSpine,
  forkSpineState,
  type SpinePoint,
} from "./inkSpine";
import type { InkContext, InkTip } from "./inkTip";
import type { LiveRenderer } from "./liveRenderer";
import { overlaps, rectAround, unionRect } from "./pixelRect";
import type { InkPreset } from "./presets";
import { createRoundTip } from "./roundTip";

const createInkTip = (size: number, { tip }: InkPreset): InkTip =>
  tip.shape === "flat" ? createFlatTip(tip) : createRoundTip(size);

/**
 * Los puntos del eje que tiene como mucho un trozo. Así, en un trazo largo y
 * sin esquinas, el trazo en curso también repinta solo el final.
 */
const MAX_PIECE_POINTS = 64;

/**
 * Los contornos de un trazo de tinta, según llegan sus puntos.
 *
 * - `add`: los contornos que ya no van a cambiar.
 * - `finish`: los que faltan, como si el trazo acabara ahí (con su punta
 *   final). No cambia lo que lleva: después puede seguir el trazo.
 *
 * Por partes o de una vez salen los mismos contornos.
 */
export const createInkOutliner = (stroke: BrushStroke, preset: InkPreset) => {
  const tip = createInkTip(stroke.size, preset);
  const spine = createSpineState();
  /** El último trozo del eje, que aún no ha acabado. */
  let piece: SpinePoint[] = [];

  /** Sigue el trozo `current` por `points`: los que acaban y el que queda. */
  const splitPieces = (
    current: readonly SpinePoint[],
    points: readonly SpinePoint[]
  ) => {
    const ended: SpinePoint[][] = [];
    let open = [...current];
    for (const next of points) {
      const end = open[open.length - 1];
      const before = open[open.length - 2];
      if (
        before &&
        (open.length === MAX_PIECE_POINTS || tip.endsPiece(before, end, next))
      ) {
        ended.push(open);
        open = [end];
      }
      open.push(next);
    }
    return { ended, open };
  };

  return {
    tip,
    add(points: readonly StrokePoint[]) {
      const added = extendSpine(stroke, preset, spine, points, false);
      const { ended, open } = splitPieces(piece, added);
      piece = open;
      return ended.map(tip.outline);
    },
    finish(points: readonly StrokePoint[]) {
      const fork = forkSpineState(spine);
      const rest = extendSpine(stroke, preset, fork, points, true);
      const { ended, open } = splitPieces(piece, rest);
      return (open.length ? [...ended, open] : ended).map(tip.outline);
    },
  };
};

/** Rellena los contornos, opacos: la opacidad se aplica al componer el trazo. */
const fillOutlines = (
  ctx: InkContext,
  stroke: BrushStroke,
  tip: InkTip,
  outlines: readonly (readonly Point[])[]
) => {
  const { r, g, b } = stroke.color;
  ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
  tip.fill(ctx, outlines);
};

/** Pinta un trazo de tinta entero. */
export const renderInk = (
  ctx: InkContext,
  stroke: BrushStroke,
  preset: InkPreset
) => {
  const outliner = createInkOutliner(stroke, preset);
  fillOutlines(ctx, stroke, outliner.tip, outliner.finish(stroke.points));
};

/** Un contorno y lo que ocupa en el canvas. */
interface PlacedOutline {
  outline: Point[];
  rect: PixelRect;
}

/**
 * Trazo de tinta en curso. Siempre se ve entero, con su punta final, así que
 * con cada tanda cambia lo que hay cerca de la punta: se borra ese recuadro y
 * se vuelven a pintar en él los contornos que lo tocan. Queda idéntico a
 * pintar el trazo de una vez (`renderInk`), y cuesta lo mismo al principio que
 * cuando ya es largo.
 */
export const createInkLiveRenderer = (
  ctx: CanvasRenderingContext2D,
  stroke: BrushStroke,
  preset: InkPreset
): LiveRenderer => {
  const outliner = createInkOutliner(stroke, preset);
  /** Los contornos que ya no cambian y los que llegan hasta la punta. */
  const settled: PlacedOutline[] = [];
  let ending: PlacedOutline[] = [];

  const place = (outlines: Point[][]) =>
    outlines.flatMap((outline): PlacedOutline[] => {
      const rect = rectAround(outline, ctx.canvas);
      return rect ? [{ outline, rect }] : [];
    });

  return {
    update(points, tail) {
      const added = place(outliner.add(points));
      const newEnding = place(outliner.finish(tail));
      const changed = [...ending, ...added, ...newEnding].reduce(
        (total: PixelRect | null, { rect }) => unionRect(total, rect),
        null
      );
      settled.push(...added);
      ending = newEnding;
      if (!changed) return;

      const { x, y, width, height } = changed;
      const touching = [...settled, ...ending].filter(({ rect }) =>
        overlaps(rect, changed)
      );
      ctx.save();
      ctx.beginPath();
      ctx.rect(x, y, width, height);
      ctx.clip();
      ctx.clearRect(x, y, width, height);
      fillOutlines(
        ctx,
        stroke,
        outliner.tip,
        touching.map(({ outline }) => outline)
      );
      ctx.restore();
    },
  };
};
