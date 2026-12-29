import { createCanvas, get2dContext } from "../../../lib/canvas";
import { createRandom } from "../../engine/brushes/random";
import type { CalendarDay, Size, StickerColor } from "../../model/types";
import {
  clearShadow,
  drawText,
  setShadow,
  textWidth,
  type TextStyle,
} from "../timeDate/stickerCanvas";

/*
 * Lo que comparten los marcos: cómo es un pintor y las ayudas de Canvas 2D.
 * Todo va en las unidades del boceto, con el origen en el centro del marco.
 */

/**
 * Lo que un marco puede salirse de su caja por cada lado, en sus unidades: la
 * sombra más grande es la de Cuadro (16 de desenfoque y 7 hacia abajo).
 */
export const FRAME_BLEED = 24;

/** Lo que enseña un marco. */
export interface FrameContent {
  /** El cuadrado de la foto que se ve, ya recortado. */
  photo: HTMLCanvasElement;
  /** Vacío, no sale. */
  title: string;
  /** null, no sale. */
  date: CalendarDay | null;
}

type Three<T> = readonly [T, T, T];

export interface FramePainter {
  size: Size;
  /** El lado de la foto dentro del marco. */
  photoSide: number;
  /** El círculo de cada color en el panel. */
  swatches: Three<string>;
  draw: (
    ctx: CanvasRenderingContext2D,
    content: FrameContent,
    color: StickerColor
  ) => void;
}

/** Un pintor cuyos tres colores (`tones`) son como los necesite su dibujo. */
export const createFramePainter = <Tone extends { swatch: string }>({
  size,
  photoSide,
  tones,
  draw,
}: {
  size: Size;
  photoSide: number;
  tones: Three<Tone>;
  draw: (
    ctx: CanvasRenderingContext2D,
    content: FrameContent,
    tone: Tone
  ) => void;
}): FramePainter => ({
  size,
  photoSide,
  swatches: [tones[0].swatch, tones[1].swatch, tones[2].swatch],
  draw: (ctx, content, color) => draw(ctx, content, tones[color]),
});

/** Un corazón, en una caja de 24. */
export const HEART_ICON =
  "M12 21C5.5 15.6 2 12.3 2 8.3 2 5.2 4.4 3 7.2 3 9.1 3 10.9 4 12 5.7 13.1 4 14.9 3 16.8 3 19.6 3 22 5.2 22 8.3c0 4-3.5 7.3-10 12.7Z";

export const white = (opacity: number) => `rgba(255, 255, 255, ${opacity})`;
export const black = (opacity: number) => `rgba(0, 0, 0, ${opacity})`;

/** Colores repartidos por igual, o cada uno en su punto (de 0 a 1). */
export type GradientStops =
  readonly string[] | readonly (readonly [number, string])[];

const addStops = (gradient: CanvasGradient, stops: GradientStops) => {
  stops.forEach((stop, index) => {
    if (typeof stop === "string") {
      gradient.addColorStop(index / (stops.length - 1), stop);
    } else {
      gradient.addColorStop(...stop);
    }
  });
  return gradient;
};

/** Un degradado en la línea `[x0, y0, x1, y1]`. */
export const linearGradient = (
  ctx: CanvasRenderingContext2D,
  line: readonly [number, number, number, number],
  stops: GradientStops
) => addStops(ctx.createLinearGradient(...line), stops);

/** Un degradado en el círculo `[x, y, radio]`; con `light`, desde ese punto. */
export const radialGradient = (
  ctx: CanvasRenderingContext2D,
  [x, y, radius]: readonly [number, number, number],
  stops: GradientStops,
  light: readonly [number, number] = [x, y]
) => addStops(ctx.createRadialGradient(...light, 0, x, y, radius), stops);

/** Un reflejo de cristal: de `from` a `to` de opacidad, cortado en `edge`. */
export const glossGradient = (
  ctx: CanvasRenderingContext2D,
  line: readonly [number, number, number, number],
  { from, to, edge }: { from: number; to: number; edge: number }
) =>
  linearGradient(ctx, line, [
    [0, white(from)],
    [edge, white(to)],
    [edge + 0.01, white(0)],
    [1, white(0)],
  ]);

export const roundRectPath = (
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number
) => {
  const path = new Path2D();
  path.roundRect(x, y, width, height, radius);
  return path;
};

export const fillDisc = (
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  fill: string | CanvasGradient
) => {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
};

interface FrameShadow {
  opacity: number;
  blur: number;
  y: number;
  x?: number;
}

/** Pinta `paint` con una sombra negra; al terminar, el contexto queda como estaba. */
export const withShadow = (
  ctx: CanvasRenderingContext2D,
  { opacity, blur, y, x }: FrameShadow,
  paint: () => void
) => {
  ctx.save();
  setShadow(ctx, black(opacity), blur, y, x);
  paint();
  ctx.restore();
};

/** La foto en un cuadrado de `side`, con las esquinas redondeadas o no. */
export const drawPhoto = (
  ctx: CanvasRenderingContext2D,
  photo: HTMLCanvasElement,
  x: number,
  y: number,
  side: number,
  radius = 0
) => {
  ctx.save();
  clearShadow(ctx);
  if (radius) ctx.clip(roundRectPath(x, y, side, side, radius));
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(photo, x, y, side, side);
  ctx.restore();
};

const GRAIN_SIZE = 160;
const grainTiles = new Map<string, HTMLCanvasElement>();

/** Un cuadro de puntos claros y oscuros, siempre los mismos con la misma `seed`. */
const grainTile = (opacity: number, seed: number) => {
  const key = `${opacity} ${seed}`;
  const cached = grainTiles.get(key);
  if (cached) return cached;
  const tile = createCanvas({ width: GRAIN_SIZE, height: GRAIN_SIZE });
  const tileContext = get2dContext(tile);
  const image = tileContext.createImageData(GRAIN_SIZE, GRAIN_SIZE);
  const random = createRandom(seed);
  for (let index = 0; index < image.data.length; index += 4) {
    const value = random();
    image.data.fill(value < 0.5 ? 0 : 255, index, index + 3);
    image.data[index + 3] = Math.abs(value - 0.5) * 2 * opacity * 255;
  }
  tileContext.putImageData(image, 0, 0);
  grainTiles.set(key, tile);
  return tile;
};

/** El grano del papel, para rellenar encima de su color. */
export const grainPattern = (
  ctx: CanvasRenderingContext2D,
  opacity: number,
  seed = 7
) => {
  const pattern = ctx.createPattern(grainTile(opacity, seed), "repeat");
  if (!pattern) return "transparent";
  // Cada punto mide media unidad.
  pattern.setTransform(new DOMMatrix().scale(0.5));
  return pattern;
};

/** Lo que se pasa de `maxWidth` por el redondeo de la medida no cuenta. */
const WIDTH_TOLERANCE = 0.01;
const ELLIPSIS = "…";

/**
 * El texto y el tamaño con que cabe en `maxWidth`: se encoge hasta `minSize`
 * y, si ni así cabe, se corta con «…».
 */
export const fitText = (
  ctx: CanvasRenderingContext2D,
  text: string,
  style: TextStyle,
  maxWidth: number,
  minSize = style.size * 0.6
): { text: string; style: TextStyle } => {
  const widthAt = (candidate: string, size: number) =>
    textWidth(ctx, candidate, { ...style, size });
  const size = Math.max(
    minSize,
    Math.min(style.size, (style.size * maxWidth) / widthAt(text, style.size))
  );
  const fitted = { ...style, size };
  if (widthAt(text, size) <= maxWidth + WIDTH_TOLERANCE) {
    return { text, style: fitted };
  }
  const letters = [...text];
  while (
    letters.length > 1 &&
    widthAt(letters.join("") + ELLIPSIS, size) > maxWidth
  ) {
    letters.pop();
  }
  return { text: letters.join("").trimEnd() + ELLIPSIS, style: fitted };
};

interface WriteOptions extends TextStyle {
  color: string;
  /** De qué lado de `x` queda el texto (por defecto, centrado). */
  align?: "left" | "center" | "right";
  /** Sin él, no se encoge. */
  maxWidth?: number;
  minSize?: number;
}

/** Escribe una línea con la línea base en `y`; si no cabe en `maxWidth`, la ajusta (`fitText`). */
export const writeText = (
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  { color, align = "center", maxWidth, minSize, ...style }: WriteOptions
) => {
  const fitted =
    maxWidth === undefined
      ? { text, style }
      : fitText(ctx, text, style, maxWidth, minSize);
  const width =
    align === "left" ? 0 : textWidth(ctx, fitted.text, fitted.style);
  const left = align === "center" ? x - width / 2 : x - width;
  ctx.fillStyle = color;
  drawText(ctx, fitted.text, left, y, fitted.style);
};
