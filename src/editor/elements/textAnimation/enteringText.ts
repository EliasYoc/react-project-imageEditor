import type { Context, SceneContext } from "konva/lib/Context";
import type { Shape } from "konva/lib/Shape";
import type { Text as KonvaText } from "konva/lib/shapes/Text";
import type { TextAnimation, TextStyle } from "../../model/types";
import type { SceneFunc } from "../konvaText";
import { layoutEntrance, type EntranceLayout } from "./entranceLayout";
import {
  createEntranceSheet,
  isUpright,
  releaseSheet,
  scaleOf,
  type EntranceSheet,
  type SheetLayer,
  type SheetStyle,
} from "./entranceSheet";
import { entranceFrameAt, type EntranceFrame } from "./entranceTiming";
import {
  CURSOR_BLINK_SECONDS,
  TEXT_ANIMATION_TRAITS,
  type PiecePose,
} from "./textAnimationTraits";

/*
 * Un texto mientras entra con su animación. Lo que ya llegó se copia de una vez
 * de la hoja (`entranceSheet`); solo se mueven, una a una, las letras o
 * palabras que están de camino. Así cuesta lo mismo en un texto corto que en
 * uno largo. Quieto, el texto no pasa por aquí: lo pinta su dibujo de siempre.
 */

/** Cuándo y con cuánto detalle se pinta un texto que entra. */
export interface TextEntranceView {
  /** El segundo de su entrada, en cada repintado. */
  seconds: () => number;
  /** Los píxeles que puede ocupar su hoja; si pasa, se pinta menor y se estira. */
  maxPixels: number;
}

/** En el lienzo: unos 24 MB por texto, solo mientras entra. */
export const CANVAS_ENTRANCE_PIXELS = 6_000_000;

/** Lo que lleva el nodo de un texto que entra para pintarse. */
interface TextEntrancePaint extends TextEntranceView, SheetStyle {
  animation: TextAnimation;
}

/** El atributo del nodo con su `TextEntrancePaint`. */
const ENTRANCE_ATTR = "textEntrance";

const entrancePaintOf = (shape: Shape) =>
  shape.getAttr(ENTRANCE_ATTR) as TextEntrancePaint | undefined;

/** Un texto que entra: el reparto de sus piezas y su hoja, si ya se pintó. */
interface Entrance {
  /** De qué salen: si algo cambia, hay que hacerlos otra vez. */
  paint: TextEntrancePaint;
  lines: unknown;
  width: number;
  height: number;
  layout: EntranceLayout;
  sheet: EntranceSheet | null;
}

const entrances = new Map<Shape, Entrance>();

const forgetEntrance = (shape: Shape, { sheet }: Entrance) => {
  if (sheet) releaseSheet(sheet);
  entrances.delete(shape);
};

/** Suelta lo que se guardó de los textos que ya entraron o se quitaron. */
export const releaseFinishedEntrances = () => {
  for (const [shape, entrance] of entrances) {
    if (!shape.getLayer() || !entrancePaintOf(shape)) {
      forgetEntrance(shape, entrance);
    }
  }
};

const entranceOf = (shape: Shape): Entrance | null => {
  const paint = entrancePaintOf(shape);
  if (!paint) return null;
  // Konva hace otro array cada vez que vuelve a repartir el texto en líneas.
  const lines = (shape as KonvaText).textArr;
  const width = shape.width();
  const height = shape.height();
  const stored = entrances.get(shape);
  if (
    stored?.paint === paint &&
    stored.lines === lines &&
    stored.width === width &&
    stored.height === height
  ) {
    return stored;
  }
  if (stored) forgetEntrance(shape, stored);
  const layout = layoutEntrance(shape, paint.drawText, paint.animation);
  const entrance = { paint, lines, width, height, layout, sheet: null };
  entrances.set(shape, entrance);
  return entrance;
};

/** Cuándo queda quieto un texto que entra, en segundos desde que empezó. */
export const entranceEndOf = (shape: Shape) =>
  entranceOf(shape)?.layout.timing.endsAt ?? 0;

/** Si cambia de tamaño mientras entra, se estira la hoja; pasado esto, se pinta otra. */
const MAX_STRETCH = 1.5;

const isTooStretched = (from: number, to: number) =>
  Math.max(to / from, from / to) > MAX_STRETCH;

/** Lo que se desplaza la sombra en el lienzo, en píxeles: no gira con el texto. */
const shadowOffsetOf = (shape: Shape, scale: number) => ({
  x: shape.shadowOffsetX() * scale,
  y: shape.shadowOffsetY() * scale,
});

const sheetFor = (
  shape: Shape,
  entrance: Entrance,
  matrix: DOMMatrix,
  isLayerCanvas: boolean
) => {
  const scale = scaleOf(matrix);
  const { sheet } = entrance;
  // La miniatura del guardado es más pequeña: le vale la hoja que haya.
  if (sheet && (!isLayerCanvas || !isTooStretched(sheet.nodeScale, scale))) {
    return sheet;
  }
  if (sheet) releaseSheet(sheet);
  entrance.sheet = createEntranceSheet(
    shape,
    entrance.layout,
    entrance.paint,
    matrix,
    shadowOffsetOf(shape, scale)
  );
  return entrance.sheet;
};

/** El centro de las letras, sobre su línea base, en tamaños de letra. */
const LETTER_MIDDLE = 0.35;

const RESTING: PiecePose = {};

/** Un fotograma de la entrada. */
interface PaintedFrame extends EntranceFrame {
  native: CanvasRenderingContext2D;
  layout: EntranceLayout;
  sheet: EntranceSheet;
  /** Cómo está cada pieza de las que están de camino. */
  poses: PiecePose[];
  fontSize: number;
  /** La opacidad con la que Konva pinta el nodo. */
  opacity: number;
}

/** Una capa de la hoja y cómo se copia al lienzo. */
interface LayerCopy {
  canvas: HTMLCanvasElement;
  matrix: DOMMatrix;
  /** Lo que cada dibujo lleva de más por cada lado (la sombra), en píxeles. */
  spread: number;
}

const layerCopies = (
  shape: Shape,
  {
    layers: { shadow, stroke, fill },
    shadowSpread,
    shadowShift,
  }: EntranceSheet,
  matrix: DOMMatrix
): Partial<Record<SheetLayer, LayerCopy>> => {
  const { a, b, c, d, e, f } = matrix;
  const offset = shadowOffsetOf(shape, scaleOf(matrix));
  const moveX = offset.x - shadowShift.x;
  const moveY = offset.y - shadowShift.y;
  return {
    shadow: shadow && {
      canvas: shadow,
      matrix: new DOMMatrix([a, b, c, d, e + moveX, f + moveY]),
      spread: shadowSpread,
    },
    stroke: stroke && { canvas: stroke, matrix, spread: 0 },
    fill: fill && { canvas: fill, matrix, spread: 0 },
  };
};

/** Copia una línea entera o, si se dice, solo hasta `until` (en el nodo). */
const paintLine = (
  { native, layout, sheet, opacity }: PaintedFrame,
  { canvas, matrix, spread }: LayerCopy,
  run: number,
  until?: number
) => {
  const { x, baseline } = layout.runs[run];
  const { left, top, slot, width, height } = sheet.runs[run];
  const { scale } = sheet;
  const fromX = x + left;
  const copied =
    until === undefined ? width + spread : Math.round((until - fromX) * scale);
  const pixels = [
    slot.x - spread,
    slot.y - spread,
    copied + spread,
    height + 2 * spread,
  ] as const;
  native.globalAlpha = opacity;
  // Sin girar y a su tamaño: en píxeles enteros, sin suavizar otra vez.
  if (isUpright(matrix) && Math.abs(matrix.a) === scale) {
    native.setTransform(
      Math.sign(matrix.a),
      0,
      0,
      1,
      Math.round(fromX * matrix.a + matrix.e),
      Math.round((baseline + top) * scale + matrix.f)
    );
    native.drawImage(canvas, ...pixels, -spread, -spread, pixels[2], pixels[3]);
    return;
  }
  native.setTransform(matrix);
  native.drawImage(
    canvas,
    ...pixels,
    fromX - spread / scale,
    baseline + top - spread / scale,
    pixels[2] / scale,
    pixels[3] / scale
  );
};

/** Copia una pieza, como está en su camino. */
const paintPiece = (
  { native, layout, sheet, fontSize, opacity }: PaintedFrame,
  { canvas, matrix, spread }: LayerCopy,
  index: number,
  pose: PiecePose
) => {
  const { x, baseline, width: advance } = layout.pieces[index];
  const { left, top, slot, width, height } = sheet.pieces[index];
  const { scale } = sheet;
  const pivotX = advance / 2;
  const pivotY = pose.isOnBaseline ? 0 : -LETTER_MIDDLE * fontSize;
  native.globalAlpha = opacity * (pose.opacity ?? 1);
  native.setTransform(matrix);
  native.translate(
    x + pivotX + (pose.x ?? 0) * fontSize,
    baseline + pivotY + (pose.y ?? 0) * fontSize
  );
  native.rotate(((pose.rotation ?? 0) * Math.PI) / 180);
  native.scale(pose.scaleX ?? 1, pose.scaleY ?? 1);
  native.drawImage(
    canvas,
    slot.x - spread,
    slot.y - spread,
    width + 2 * spread,
    height + 2 * spread,
    left - pivotX - spread / scale,
    top - pivotY - spread / scale,
    (width + 2 * spread) / scale,
    (height + 2 * spread) / scale
  );
};

/** Copia lo que se ve de una línea: lo que ya llegó, de una vez, y lo demás. */
const paintRun = (frame: PaintedFrame, layer: LayerCopy, run: number) => {
  const { layout, poses, arrivedCount } = frame;
  const { pieces } = layout;
  const { first, end } = layout.runs[run];
  if (first === end) return;
  if (arrivedCount >= end) {
    paintLine(frame, layer, run);
    return;
  }
  // La última que llegó se copia aparte, entera: en la línea, su contorno y su
  // sombra se cortarían donde empieza la siguiente, que aún no está.
  const lastArrived = arrivedCount - 1;
  if (lastArrived > first) {
    const previous = pieces[lastArrived - 1];
    const previousEnd = previous.x + previous.width;
    paintLine(frame, layer, run, (previousEnd + pieces[lastArrived].x) / 2);
  }
  const shownEnd = Math.min(end, arrivedCount + poses.length);
  for (let index = Math.max(first, lastArrived); index < shownEnd; index++) {
    const pose = index < arrivedCount ? RESTING : poses[index - arrivedCount];
    paintPiece(frame, layer, index, pose);
  }
};

/**
 * Las capas en el orden en que Konva pinta el texto quieto, para que no cambie
 * nada al terminar. Con contorno o degradado, la sombra de todo el texto va
 * debajo; si no, cada línea lleva la suya, que cae sobre la anterior.
 */
const passesOf = ({ hasStroke, hasGradient }: SheetStyle): SheetLayer[][] =>
  hasStroke || hasGradient
    ? [["shadow"], ["stroke", "fill"]]
    : [["shadow", "fill"]];

/** El cursor de Máquina de escribir, tras la última letra. */
const paintCursor = (
  context: Context,
  shape: Shape,
  { native, layout, arrivedCount, fontSize }: PaintedFrame,
  seconds: number
) => {
  const { pieces, timing } = layout;
  // Mientras escribe está fijo; al terminar, parpadea.
  const sinceArrived = Math.max(0, seconds - timing.arrivedAt);
  if (Math.floor(sinceArrived / CURSOR_BLINK_SECONDS) % 2 !== 0) return;
  const { x, baseline, width } =
    arrivedCount > 0 ? pieces[arrivedCount - 1] : { ...pieces[0], width: 0 };
  native.fillStyle = (context as SceneContext)._getFillStyle(shape);
  native.fillRect(
    x + width + 0.05 * fontSize,
    baseline - 0.85 * fontSize,
    0.07 * fontSize,
    fontSize
  );
};

/**
 * El dibujo (`sceneFunc`) de un texto que entra. En otro canvas que no es el de
 * su capa (la miniatura del guardado) sale entero.
 */
export const drawEnteringText: SceneFunc = (context, shape) => {
  const entrance = entranceOf(shape);
  if (!entrance) return;
  const { layout, paint } = entrance;
  const native = context._context;
  const isLayerCanvas =
    native.canvas === shape.getLayer()?.getNativeCanvasElement();
  const matrix = native.getTransform();
  const sheet = sheetFor(shape, entrance, matrix, isLayerCanvas);
  if (!sheet) return;

  const { isTyped, pose } = TEXT_ANIMATION_TRAITS[paint.animation.id];
  const seconds = isLayerCanvas ? paint.seconds() : Infinity;
  const { arrivedCount, progress } = entranceFrameAt(layout.timing, seconds);
  const frame: PaintedFrame = {
    native,
    layout,
    sheet,
    arrivedCount,
    progress,
    poses: progress.map((value, index) => pose(value, arrivedCount + index)),
    fontSize: (shape as KonvaText).fontSize(),
    opacity: native.globalAlpha,
  };
  const copies = layerCopies(shape, sheet, matrix);

  native.save();
  for (const layers of passesOf(paint)) {
    for (let run = 0; run < layout.runs.length; run++) {
      for (const layer of layers) {
        const copy = copies[layer];
        if (copy) paintRun(frame, copy, run);
      }
    }
  }
  native.restore();
  if (isTyped && seconds < layout.timing.endsAt) {
    paintCursor(context, shape, frame, seconds);
  }
};

/**
 * Los atributos de Konva que cambian mientras un texto entra. La sombra no la
 * pone Konva: va en la hoja, y se copia con cada pieza.
 */
export const enteringTextConfig = (
  {
    stroke,
    shadow,
    gradient,
  }: Pick<TextStyle, "stroke" | "shadow" | "gradient">,
  animation: TextAnimation,
  drawText: SceneFunc,
  { seconds, maxPixels }: TextEntranceView
) => {
  const paint: TextEntrancePaint = {
    animation,
    seconds,
    maxPixels,
    drawText,
    hasGradient: gradient !== null,
    hasStroke: stroke.isEnabled,
    hasShadow: shadow.isEnabled,
  };
  return { [ENTRANCE_ATTR]: paint, shadowEnabled: false };
};
