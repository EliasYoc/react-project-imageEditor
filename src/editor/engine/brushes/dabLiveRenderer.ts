import { createCanvas, get2dContext } from "../../../lib/canvas";
import type { PixelRect } from "../webgl/tiles";
import type { BrushStroke } from "./brushStroke";
import { createDabState, forkDabState, planDabs, type Dab } from "./dabEngine";
import type { LiveRenderer } from "./liveRenderer";
import { rectAround } from "./pixelRect";
import type { DabPreset } from "./presets";
import { tipDrawScale } from "./tips";

/**
 * Pinta algo provisional en `ctx`. Guarda antes lo que hay debajo, para poder
 * quitarlo y dejarlo todo como estaba, píxel a píxel.
 */
const createProvisionalPainter = (ctx: CanvasRenderingContext2D) => {
  let saved: CanvasRenderingContext2D | null = null;
  let area: PixelRect | null = null;

  /** Un canvas donde cabe `rect`. Solo crece: cambiarlo de tamaño cuesta. */
  const roomFor = (rect: PixelRect) => {
    saved ??= get2dContext(createCanvas({ width: 1, height: 1 }));
    const { canvas } = saved;
    if (canvas.width < rect.width) canvas.width = rect.width;
    if (canvas.height < rect.height) canvas.height = rect.height;
    return saved;
  };

  return {
    /** Quita lo provisional, si lo hay. */
    undo() {
      if (!area || !saved) return;
      const { x, y, width, height } = area;
      ctx.clearRect(x, y, width, height);
      ctx.drawImage(saved.canvas, 0, 0, width, height, x, y, width, height);
      area = null;
    },

    /** Llama a `paint`, que solo puede pintar dentro de `rect`. */
    paint(rect: PixelRect, paint: () => void) {
      const { x, y, width, height } = rect;
      const under = roomFor(rect);
      under.clearRect(0, 0, width, height);
      under.drawImage(ctx.canvas, x, y, width, height, 0, 0, width, height);
      area = rect;
      paint();
    },
  };
};

/**
 * Trazo de sellos en curso: `paintDabs` estampa los nuevos, una sola vez, y
 * encima los del final provisional (`tail`), que se quitan con la siguiente
 * tanda.
 */
export const createDabLiveRenderer = (
  ctx: CanvasRenderingContext2D,
  stroke: BrushStroke,
  preset: DabPreset,
  paintDabs: (dabs: readonly Dab[]) => void
): LiveRenderer => {
  const state = createDabState(stroke);
  const ending = createProvisionalPainter(ctx);
  /** La punta es un cuadrado, y girado llega hasta su esquina. */
  const reach = (dab: Dab) =>
    dab.size * tipDrawScale(preset.tip) * Math.SQRT1_2;
  return {
    update(points, tail) {
      ending.undo();
      paintDabs(planDabs(stroke, preset, state, points, false));
      // Con una copia del estado: después puede seguir el trazo.
      const rest = planDabs(stroke, preset, forkDabState(state), tail, true);
      const rect = rectAround(rest, ctx.canvas, reach);
      if (rect) ending.paint(rect, () => paintDabs(rest));
    },
  };
};
