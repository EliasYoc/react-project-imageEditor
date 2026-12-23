import { rgbToCss, type ToastColors } from "./toastColors";
import { toastFont, type ToastLayout } from "./toastLayout";
import {
  BODY_PADDING,
  ICON_SIZE,
  LINE_HEIGHT,
  PILL_HEIGHT,
  PILL_PADDING_START,
  PILL_TEXT_START,
} from "./toastSizes";
import { traceToastPath, type ToastShape } from "./toastPath";
import { spring, type ToastFrame } from "./toastFrames";
import type { ToastKind } from "./toastTypes";

/** Cuánto se aparta hacia su borde al entrar y al salir. */
const SLIDE_DISTANCE = 14;
const SHADOW_BLUR = 16;
const SHADOW_OFFSET_Y = 4;
/** Radio del círculo de color detrás del icono. */
const ICON_BACKDROP_RADIUS = 9;
const ICON_BACKDROP_OPACITY = 0.16;
/** Radio y opacidad del círculo de «cargando» y de su guía. */
const SPINNER_RADIUS = 6.5;
const SPINNER_TRACK_OPACITY = 0.25;
/** Lo que mide el arco que gira (un poco más de media vuelta). */
const SPINNER_ARC = Math.PI * 1.3;
const STROKE_WIDTH = 1.8;
/** Por debajo de este alto, la caja se va estrechando hacia la cápsula. */
const LOW_BODY_HEIGHT = 20;

export interface PaintToastInput {
  layout: ToastLayout;
  frame: ToastFrame;
  colors: ToastColors;
  kind: ToastKind;
  fontFamily: string;
}

const clamp01 = (value: number) => Math.max(0, Math.min(1, value));
const lerp = (from: number, to: number, amount: number) =>
  from + (to - from) * amount;

/** Dónde está cada parte de la silueta en este momento. */
const shapeAt = ({ layout, frame }: PaintToastInput): ToastShape => {
  const [vertical, horizontal] = layout.anchor.split("-");
  // El ancho pasa del de «cargando» al del título con un pequeño rebote.
  const widthMix =
    frame.morph <= 0 ? 0 : frame.morph >= 1 ? 1 : spring(frame.morph, 6, 9);
  const pillWidth = lerp(
    layout.loadingPillWidth,
    layout.titlePillWidth,
    Math.max(0, widthMix)
  );
  const pillLeft =
    horizontal === "left"
      ? 0
      : horizontal === "right"
        ? layout.width - pillWidth
        : (layout.width - pillWidth) / 2;
  const pillRight = pillLeft + pillWidth;
  const opensUpward = vertical === "bottom";
  const bodyHeight = layout.bodyHeight * frame.openHeight;
  // Una caja muy baja se estrecha hasta la cápsula: si no, al cerrarse
  // quedaría un instante como una tira fina que sobresale a los lados.
  const widening =
    Math.max(0, frame.openWidth) * Math.min(1, bodyHeight / LOW_BODY_HEIGHT);
  return {
    opensUpward,
    edgeY: opensUpward ? layout.height : 0,
    pillLeft,
    pillRight,
    bodyLeft: lerp(pillLeft, 0, widening),
    bodyRight: lerp(pillRight, layout.width, widening),
    bodyHeight,
  };
};

const drawKindIcon = (
  ctx: CanvasRenderingContext2D,
  kind: Exclude<ToastKind, "none">,
  x: number,
  y: number
) => {
  ctx.beginPath();
  if (kind === "success") {
    ctx.moveTo(x - 4, y);
    ctx.lineTo(x - 1.2, y + 2.8);
    ctx.lineTo(x + 4, y - 3);
  } else if (kind === "error") {
    ctx.moveTo(x - 3, y - 3);
    ctx.lineTo(x + 3, y + 3);
    ctx.moveTo(x + 3, y - 3);
    ctx.lineTo(x - 3, y + 3);
  } else if (kind === "warning") {
    ctx.moveTo(x, y - 4);
    ctx.lineTo(x, y + 0.5);
    // Un trazo casi sin largo con punta redonda: el punto.
    ctx.moveTo(x, y + 4);
    ctx.lineTo(x, y + 4.1);
  } else {
    ctx.moveTo(x, y - 4.1);
    ctx.lineTo(x, y - 4);
    ctx.moveTo(x, y - 0.5);
    ctx.lineTo(x, y + 4);
  }
  ctx.stroke();
};

/** El círculo que gira y el texto de «cargando». */
const drawLoading = (
  ctx: CanvasRenderingContext2D,
  input: PaintToastInput,
  shape: ToastShape,
  centerY: number,
  opacity: number
) => {
  const { colors, frame, layout } = input;
  const iconX = shape.pillLeft + PILL_PADDING_START + ICON_SIZE / 2;
  ctx.strokeStyle = colors.neutral;
  ctx.globalAlpha = opacity * SPINNER_TRACK_OPACITY;
  ctx.beginPath();
  ctx.arc(iconX, centerY, SPINNER_RADIUS, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = opacity;
  ctx.beginPath();
  ctx.arc(
    iconX,
    centerY,
    SPINNER_RADIUS,
    frame.spinnerAngle,
    frame.spinnerAngle + SPINNER_ARC
  );
  ctx.stroke();
  ctx.fillStyle = colors.neutral;
  ctx.fillText(layout.loadingText, shape.pillLeft + PILL_TEXT_START, centerY);
};

/** El icono del tipo y el título. */
const drawMessage = (
  ctx: CanvasRenderingContext2D,
  input: PaintToastInput,
  shape: ToastShape,
  centerY: number,
  opacity: number
) => {
  const { colors, kind, layout } = input;
  ctx.globalAlpha = opacity;
  if (kind !== "none") {
    const iconX = shape.pillLeft + PILL_PADDING_START + ICON_SIZE / 2;
    ctx.globalAlpha = opacity * ICON_BACKDROP_OPACITY;
    ctx.fillStyle = rgbToCss(colors.accent);
    ctx.beginPath();
    ctx.arc(iconX, centerY, ICON_BACKDROP_RADIUS, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = opacity;
    // El trazo del icono, con el color legible del título: un color propio
    // muy claro (un amarillo) apenas se vería sobre el fondo claro.
    ctx.strokeStyle = colors.title;
    drawKindIcon(ctx, kind, iconX, centerY);
  }
  ctx.fillStyle = colors.title;
  ctx.fillText(layout.title, shape.pillLeft + layout.titleStart, centerY);
};

const drawDescription = (
  ctx: CanvasRenderingContext2D,
  input: PaintToastInput,
  shape: ToastShape,
  opacity: number
) => {
  const { colors, fontFamily, layout } = input;
  const regionTop = shape.opensUpward
    ? shape.edgeY - PILL_HEIGHT - shape.bodyHeight
    : shape.edgeY + PILL_HEIGHT;
  ctx.globalAlpha = opacity;
  ctx.font = toastFont("body", fontFamily);
  ctx.fillStyle = colors.description;
  layout.lines.forEach((line, index) => {
    const y = regionTop + BODY_PADDING - 2 + (index + 0.5) * LINE_HEIGHT;
    ctx.fillText(line, BODY_PADDING, y);
  });
};

/**
 * Pinta la notificación como se ve en `frame`, dentro de su marco: de (0, 0)
 * a (`layout.width`, `layout.height`), en unidades de notificación. Quien la
 * usa mueve y escala `ctx` antes. La sombra sale un poco del marco.
 */
export const paintToast = (
  ctx: CanvasRenderingContext2D,
  input: PaintToastInput
) => {
  const { colors, fontFamily, frame } = input;
  if (!frame.isVisible) return;
  const shape = shapeAt(input);
  const centerX = (shape.pillLeft + shape.pillRight) / 2;
  const centerY = shape.opensUpward
    ? shape.edgeY - PILL_HEIGHT / 2
    : shape.edgeY + PILL_HEIGHT / 2;
  const slide = (shape.opensUpward ? 1 : -1) * SLIDE_DISTANCE * frame.slide;

  ctx.save();
  ctx.globalAlpha = frame.opacity;
  ctx.translate(centerX, centerY + slide);
  ctx.scale(frame.scale, frame.scale);
  ctx.translate(-centerX, -centerY);

  traceToastPath(ctx, shape);
  ctx.save();
  ctx.shadowColor = colors.shadow;
  ctx.shadowBlur = SHADOW_BLUR;
  ctx.shadowOffsetY = SHADOW_OFFSET_Y;
  ctx.fillStyle = colors.background;
  ctx.fill();
  ctx.restore();
  if (colors.border) {
    ctx.strokeStyle = colors.border;
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  // Lo de dentro se recorta con la silueta: mientras se abre, no se sale.
  ctx.save();
  traceToastPath(ctx, shape);
  ctx.clip();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.lineWidth = STROKE_WIDTH;
  ctx.font = toastFont("title", fontFamily);
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  // «Cargando» se va en la primera mitad del cambio y el mensaje llega después.
  const loadingOpacity = clamp01(1 - frame.morph / 0.5);
  const messageOpacity = clamp01((frame.morph - 0.4) / 0.6);
  if (loadingOpacity > 0) {
    drawLoading(ctx, input, shape, centerY, frame.opacity * loadingOpacity);
  }
  if (messageOpacity > 0) {
    drawMessage(ctx, input, shape, centerY, frame.opacity * messageOpacity);
  }
  if (shape.bodyHeight > 1 && frame.contentOpacity > 0) {
    drawDescription(ctx, input, shape, frame.opacity * frame.contentOpacity);
  }
  ctx.restore();
  ctx.restore();
};
