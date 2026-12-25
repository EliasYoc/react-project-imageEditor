/*
 * Los dígitos de siete segmentos de Despertador y Cámara, con las medidas
 * del boceto: cada dígito mide 0,5 × 1 (en la unidad del tamaño de la
 * letra), y cada segmento es un hexágono de 0,09 de grueso.
 */

/** Lo que mide un dígito de ancho, en la unidad del tamaño de la letra. */
export const DIGIT_WIDTH = 0.5;

type Segment = "a" | "b" | "c" | "d" | "e" | "f" | "g";

const LIT_SEGMENTS: Record<string, string> = {
  "0": "abcdef",
  "1": "bc",
  "2": "abdeg",
  "3": "abcdg",
  "4": "bcfg",
  "5": "acdfg",
  "6": "acdefg",
  "7": "abc",
  "8": "abcdefg",
  "9": "abcdfg",
};

const THICKNESS = 0.09;
const HORIZONTAL_LEFT = 0.06;
const HORIZONTAL_LENGTH = 0.38;
const VERTICAL_LENGTH = 0.43;

const polygon = (points: [number, number][]) => {
  const path = new Path2D();
  points.forEach(([x, y], index) =>
    index ? path.lineTo(x, y) : path.moveTo(x, y)
  );
  path.closePath();
  return path;
};

const horizontal = (top: number) => {
  const left = HORIZONTAL_LEFT;
  const right = left + HORIZONTAL_LENGTH;
  const tip = HORIZONTAL_LENGTH * 0.12;
  return polygon([
    [left, top + THICKNESS / 2],
    [left + tip, top],
    [right - tip, top],
    [right, top + THICKNESS / 2],
    [right - tip, top + THICKNESS],
    [left + tip, top + THICKNESS],
  ]);
};

const vertical = (left: number, top: number) => {
  const bottom = top + VERTICAL_LENGTH;
  const tip = VERTICAL_LENGTH * 0.11;
  return polygon([
    [left + THICKNESS / 2, top],
    [left + THICKNESS, top + tip],
    [left + THICKNESS, bottom - tip],
    [left + THICKNESS / 2, bottom],
    [left, bottom - tip],
    [left, top + tip],
  ]);
};

let segmentPaths: Record<Segment, Path2D> | null = null;

/** Los segmentos se crean la primera vez que se pintan (no hay Path2D en los tests). */
const getSegmentPaths = () =>
  (segmentPaths ??= {
    a: horizontal(0),
    d: horizontal(1 - THICKNESS),
    g: horizontal(0.455),
    f: vertical(0, 0.05),
    b: vertical(DIGIT_WIDTH - THICKNESS, 0.05),
    e: vertical(0, 1 - 0.05 - VERTICAL_LENGTH),
    c: vertical(DIGIT_WIDTH - THICKNESS, 1 - 0.05 - VERTICAL_LENGTH),
  });

/**
 * Rellena con el `fillStyle` de `ctx` los segmentos encendidos (`lit`) o los
 * apagados de `digit` (null: todos apagados), con la esquina en (`x`, `y`) y
 * la letra de `size`.
 */
export const fillSegments = (
  ctx: CanvasRenderingContext2D,
  digit: string | null,
  x: number,
  y: number,
  size: number,
  lit: boolean
) => {
  const litSegments = digit === null ? "" : LIT_SEGMENTS[digit];
  const paths = getSegmentPaths();
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, size);
  for (const segment of "abcdefg" as Iterable<Segment>) {
    if (litSegments.includes(segment) === lit) ctx.fill(paths[segment]);
  }
  ctx.restore();
};
