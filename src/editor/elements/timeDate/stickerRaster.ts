import type { Shape } from "konva/lib/Shape";
import { createCanvas, get2dContext } from "../../../lib/canvas";
import type { Size } from "../../model/types";

/*
 * Un sticker que cuesta pintar, guardado ya pintado: mientras se arrastra (o
 * se mueve otra cosa de su capa) solo se copia. La copia se pinta con el giro
 * y la escala de la pantalla, y se coloca en píxeles enteros: se ve igual que
 * pintándolo en cada repintado.
 */

/** El giro y la escala de una transformación, sin la posición. */
type Linear = Pick<DOMMatrix, "a" | "b" | "c" | "d">;

/** Los valores de los que sale el dibujo: con uno distinto, es otro. */
type StickerKey = readonly unknown[];

interface Raster {
  /** Qué sticker es (lo que cambia su dibujo). */
  key: StickerKey;
  canvas: HTMLCanvasElement;
  /** Con qué giro y escala se pintó. */
  linear: Linear;
  /** De la esquina del sticker a la de `canvas`, en píxeles. */
  left: number;
  top: number;
  /** El giro y la escala del último repintado. */
  shown: Linear;
}

/** Si el sticker no dice cuánto se sale de su caja: esta parte de su lado mayor. */
const DEFAULT_BLEED = 0.03;
/** Mientras cambia de tamaño se estira la copia; pasado esto se pinta otra. */
const MAX_STRETCH = 1.5;
/** Cuánto esperar sin cambios de tamaño ni de giro para volver a pintarlo nítido. */
const SETTLE_MS = 120;

const rasters = new WeakMap<Shape, Raster>();
const settleTimers = new WeakMap<Shape, ReturnType<typeof setTimeout>>();

const isSameKey = (one: StickerKey, other: StickerKey) =>
  one.length === other.length &&
  one.every((value, index) => value === other[index]);

const isSameLinear = (one: Linear, other: Linear) =>
  (["a", "b", "c", "d"] as const).every(
    (key) => Math.abs(one[key] - other[key]) < 1e-4
  );

const scaleOf = ({ a, b }: Linear) => Math.hypot(a, b);

const isTooStretched = (from: Linear, to: Linear) => {
  const stretch = scaleOf(to) / scaleOf(from);
  return Math.max(stretch, 1 / stretch) > MAX_STRETCH;
};

/**
 * Los píxeles enteros que ocupa la caja, con `bleed` unidades más por cada
 * lado, girada y escalada.
 */
export const pixelBounds = (
  { a, b, c, d }: Linear,
  { width, height }: Size,
  bleed: number
) => {
  const corners = [-bleed, width + bleed].flatMap((x) =>
    [-bleed, height + bleed].map((y) => [a * x + c * y, b * x + d * y])
  );
  const xs = corners.map(([x]) => x);
  const ys = corners.map(([, y]) => y);
  const left = Math.floor(Math.min(...xs));
  const top = Math.floor(Math.min(...ys));
  return {
    left,
    top,
    width: Math.ceil(Math.max(...xs)) - left,
    height: Math.ceil(Math.max(...ys)) - top,
  };
};

interface StickerPaint {
  /** Lo que identifica el dibujo: con otra, se vuelve a pintar. */
  key: StickerKey;
  /** Lo que mide el sticker, en sus unidades. */
  box: Size;
  /** Lo que el dibujo (su sombra) puede salirse de la caja, en sus unidades. */
  bleed?: number;
  draw: (ctx: CanvasRenderingContext2D) => void;
}

/** Pinta el sticker en un canvas aparte; null si ocuparía más que el lienzo (muy ampliado). */
const createRaster = (
  {
    key,
    box,
    bleed = Math.max(box.width, box.height) * DEFAULT_BLEED,
    draw,
  }: StickerPaint,
  linear: Linear,
  target: HTMLCanvasElement
): Raster | null => {
  const { left, top, ...size } = pixelBounds(linear, box, bleed);
  if (size.width * size.height > target.width * target.height) return null;
  const canvas = createCanvas(size);
  const ctx = get2dContext(canvas);
  ctx.setTransform(linear.a, linear.b, linear.c, linear.d, -left, -top);
  draw(ctx);
  return { key, canvas, linear, left, top, shown: linear };
};

/** Suelta la copia de `shape`, si tiene: ya se pinta de otra forma. */
export const forgetRaster = (shape: Shape) => rasters.delete(shape);

/** Vuelve a dibujar la capa cuando el sticker deje de cambiar de tamaño y de giro. */
const repaintWhenSettled = (shape: Shape) => {
  clearTimeout(settleTimers.get(shape));
  settleTimers.set(
    shape,
    setTimeout(() => shape.getLayer()?.batchDraw(), SETTLE_MS)
  );
};

/**
 * Pinta el sticker de `shape` en su capa con la copia guardada. Si cambia de
 * tamaño o de giro (al pellizcarlo, con las asas o con el zoom), estira la
 * que hay y la pinta nítida al parar.
 */
export const paintWithRaster = (
  ctx: CanvasRenderingContext2D,
  shape: Shape,
  paint: StickerPaint
) => {
  // La miniatura del guardado dibuja la capa en otro canvas, a su resolución.
  if (shape.getLayer()?.getNativeCanvasElement() !== ctx.canvas) {
    paint.draw(ctx);
    return;
  }
  const matrix = ctx.getTransform();
  let raster = rasters.get(shape) ?? null;
  const isReusable =
    raster !== null &&
    isSameKey(raster.key, paint.key) &&
    // Nítida, o cambiando de tamaño o de giro ahora mismo.
    (isSameLinear(raster.linear, matrix) ||
      (!isSameLinear(raster.shown, matrix) &&
        !isTooStretched(raster.linear, matrix)));
  if (!isReusable) {
    raster = createRaster(paint, matrix, ctx.canvas);
    if (raster) rasters.set(shape, raster);
    else rasters.delete(shape);
  }
  if (!raster) {
    paint.draw(ctx);
    return;
  }

  raster.shown = matrix;
  const { canvas, linear, left, top } = raster;
  ctx.save();
  if (isSameLinear(linear, matrix)) {
    ctx.setTransform(1, 0, 0, 1, Math.round(matrix.e), Math.round(matrix.f));
  } else {
    // De los píxeles de la copia a las unidades del sticker.
    const { a, b, c, d } = linear;
    const area = a * d - b * c;
    ctx.transform(d / area, -b / area, -c / area, a / area, 0, 0);
    repaintWhenSettled(shape);
  }
  ctx.drawImage(canvas, left, top);
  ctx.restore();
};
