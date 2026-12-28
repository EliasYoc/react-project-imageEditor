import { getFont, type FontId } from "../fonts";

/*
 * Ayudas de Canvas 2D para pintar los stickers de hora y fecha con las
 * medidas del boceto (que era CSS): los textos se colocan en su caja de
 * línea como en CSS, con su espaciado entre letras, y las sombras se dan en
 * las unidades del dibujo. Las usan también los marcos de foto.
 */

export interface TextStyle {
  font: FontId;
  weight: number;
  /** El tamaño de la letra, en las unidades del dibujo. */
  size: number;
  /** El espacio de más entre letras (`letter-spacing`), en las mismas unidades. */
  spacing?: number;
}

/**
 * Los textos se dibujan con la letra 10 veces más grande y el contexto 10
 * veces más pequeño: los tamaños del boceto son pequeños (4–30 unidades) y
 * así ningún navegador los redondea ni los dibuja peor.
 */
export const TEXT_SCALE = 10;

const setFont = (ctx: CanvasRenderingContext2D, style: TextStyle) => {
  ctx.font = `${style.weight} ${style.size * TEXT_SCALE}px ${getFont(style.font).family}`;
};

const glyphWidth = (ctx: CanvasRenderingContext2D, text: string) =>
  ctx.measureText(text).width / TEXT_SCALE;

/** Lo que mide `text` de ancho, con su espaciado entre letras. */
export const textWidth = (
  ctx: CanvasRenderingContext2D,
  text: string,
  style: TextStyle
) => {
  setFont(ctx, style);
  const spacing = style.spacing ?? 0;
  if (!spacing) return glyphWidth(ctx, text);
  const letters = [...text];
  return (
    letters.reduce((width, letter) => width + glyphWidth(ctx, letter), 0) +
    spacing * (letters.length - 1)
  );
};

/** Escribe `text` desde `x` (a la izquierda), con la línea base en `y`. */
export const drawText = (
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  style: TextStyle
) => {
  ctx.save();
  ctx.scale(1 / TEXT_SCALE, 1 / TEXT_SCALE);
  setFont(ctx, style);
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  const spacing = style.spacing ?? 0;
  if (!spacing) {
    ctx.fillText(text, x * TEXT_SCALE, y * TEXT_SCALE);
  } else {
    // Sin `ctx.letterSpacing` (Safari no lo tiene en todas las versiones):
    // letra a letra.
    let letterX = x;
    for (const letter of text) {
      ctx.fillText(letter, letterX * TEXT_SCALE, y * TEXT_SCALE);
      letterX += glyphWidth(ctx, letter) + spacing;
    }
  }
  ctx.restore();
};

/** Escribe `text` centrado en `centerX`, con la línea base en `y`. */
export const drawCenteredText = (
  ctx: CanvasRenderingContext2D,
  text: string,
  centerX: number,
  y: number,
  style: TextStyle
) => drawText(ctx, text, centerX - textWidth(ctx, text, style) / 2, y, style);

/**
 * La línea base de un texto en una caja de línea que empieza en `lineTop` y
 * mide `lineHeight` (por defecto, el tamaño de la letra: `line-height: 1`),
 * como la coloca CSS: el alto de la fuente, centrado en la caja.
 */
export const lineBaseline = (
  ctx: CanvasRenderingContext2D,
  style: TextStyle,
  lineTop: number,
  lineHeight = style.size
) => {
  setFont(ctx, style);
  const metrics = ctx.measureText("0");
  const ascent = metrics.fontBoundingBoxAscent / TEXT_SCALE;
  const descent = metrics.fontBoundingBoxDescent / TEXT_SCALE;
  return lineTop + (lineHeight - ascent - descent) / 2 + ascent;
};

/** Píxeles del canvas por unidad del dibujo, con la transformación de `ctx`. */
const pixelsPerUnit = (ctx: CanvasRenderingContext2D) => {
  const { a, b } = ctx.getTransform();
  return Math.hypot(a, b);
};

/**
 * Pone una sombra con las medidas en unidades del dibujo. La sombra de canvas
 * va en píxeles y no sigue la transformación: se convierte aquí.
 */
export const setShadow = (
  ctx: CanvasRenderingContext2D,
  color: string,
  blur: number,
  offsetY = 0,
  offsetX = 0
) => {
  const scale = pixelsPerUnit(ctx);
  ctx.shadowColor = color;
  ctx.shadowBlur = blur * scale;
  ctx.shadowOffsetX = offsetX * scale;
  ctx.shadowOffsetY = offsetY * scale;
};

export const clearShadow = (ctx: CanvasRenderingContext2D) => {
  ctx.shadowColor = "transparent";
  ctx.shadowBlur = 0;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 0;
};

const parseHex = (hex: string) => [
  parseInt(hex.slice(1, 3), 16),
  parseInt(hex.slice(3, 5), 16),
  parseInt(hex.slice(5, 7), 16),
];

/** `color-mix(in srgb, from (1 − amount), to amount)` de dos colores `#rrggbb`. */
export const mixColors = (from: string, to: string, amount: number) => {
  const target = parseHex(to);
  const mixed = parseHex(from).map((channel, index) =>
    Math.round(channel + (target[index] - channel) * amount)
  );
  return `rgb(${mixed.join(", ")})`;
};

/** Un color `#rrggbb` con transparencia. */
export const withAlpha = (hex: string, alpha: number) =>
  `rgba(${parseHex(hex).join(", ")}, ${alpha})`;

/** La parte de una caja redondeada que tapa la misma caja movida `offsetY`: un borde de luz o de sombra. */
export const roundRectEdge = (
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
  offsetY: number
) => {
  const edge = new Path2D();
  edge.roundRect(x, y, width, height, radius);
  edge.roundRect(x, y + offsetY, width, height, radius);
  return edge;
};

const iconPaths = new Map<string, Path2D>();

const iconPath = (path: string) => {
  let cached = iconPaths.get(path);
  if (!cached) {
    cached = new Path2D(path);
    iconPaths.set(path, cached);
  }
  return cached;
};

/**
 * Traza un icono de lucide (caja de 24) de `size` de lado, con la esquina en
 * (`x`, `y`) y el grosor de trazo `strokeWidth` en su caja de 24.
 */
export const strokeIcon = (
  ctx: CanvasRenderingContext2D,
  paths: readonly string[],
  x: number,
  y: number,
  size: number,
  strokeWidth: number
) => {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 24, size / 24);
  ctx.lineWidth = strokeWidth;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (const path of paths) ctx.stroke(iconPath(path));
  ctx.restore();
};

/** Rellena un icono (caja de 24) de `size` de lado, con la esquina en (`x`, `y`). */
export const fillIcon = (
  ctx: CanvasRenderingContext2D,
  path: string,
  x: number,
  y: number,
  size: number
) => {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 24, size / 24);
  ctx.fill(iconPath(path));
  ctx.restore();
};

/** Los iconos de lucide de los stickers. */
export const ICONS = {
  clock: ["M2 12a10 10 0 1 0 20 0a10 10 0 1 0-20 0", "M12 6v6l4 2"],
  calendar: [
    "M8 2v4",
    "M16 2v4",
    "M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z",
    "M3 10h18",
  ],
  sun: [
    "M8 12a4 4 0 1 0 8 0a4 4 0 1 0-8 0",
    "M12 2v2",
    "M12 20v2",
    "m4.93 4.93 1.41 1.41",
    "m17.66 17.66 1.41 1.41",
    "M2 12h2",
    "M20 12h2",
    "m6.34 17.66-1.41 1.41",
    "m19.07 4.93-1.41 1.41",
  ],
  moon: ["M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"],
} as const;
