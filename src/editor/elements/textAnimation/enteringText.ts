import type { Context, SceneContext } from "konva/lib/Context";
import type { Shape } from "konva/lib/Shape";
import { stringToArray, type Text as KonvaText } from "konva/lib/shapes/Text";
import type { TextAnimation, TextStyle } from "../../model/types";
import type { ChangeRows } from "../../../lib/textLineBackground/drawTextLineBackground";
import type { SceneFunc } from "../konvaText";
import {
  layoutEntrance,
  LETTER_MIDDLE,
  type EntranceLayout,
} from "./entranceLayout";
import {
  createEntranceSheet,
  isUpright,
  releaseSheet,
  scaleOf,
  SOFT_DENSITY,
  type EntranceSheet,
  type SheetLayer,
  type SheetStyle,
} from "./entranceSheet";
import { entranceFrameAt, type EntranceFrame } from "./entranceTiming";
import { growRows } from "./growingBox";
import {
  CURSOR_BLINK_SECONDS,
  scrambledSign,
  shakeAfter,
  TEXT_ANIMATION_TRAITS,
  type PiecePose,
  type TextAnimationTraits,
} from "./textAnimationTraits";

/*
 * Un texto mientras entra con su animación. Lo que ya llegó se copia de una vez
 * de la hoja (`entranceSheet`); solo se mueven, una a una, las letras o
 * palabras que están de camino. Así cuesta lo mismo en un texto corto que en
 * uno largo. Quieto, el texto no pasa por aquí: lo pinta su dibujo de siempre.
 */

/** Cuándo y con cuánto detalle se pinta un texto que entra. */
export interface TextEntranceView {
  /** El segundo de su entrada, en cada repintado; `Infinity`: entero. */
  seconds: () => number;
  /** Los píxeles que puede ocupar su hoja; si pasa, se pinta menor y se estira. */
  maxPixels: number;
  /**
   * Al exportar: sin los atajos con los que va fluido en el lienzo, para que no
   * se note cuándo termina de entrar.
   */
  isSharp?: boolean;
}

/** En el lienzo, entre todos los textos que entran a la vez: unos 24 MB. */
export const CANVAS_ENTRANCE_PIXELS = 6_000_000;

/** Al exportar, también entre todos: más nítidos, y son unos 48 MB. */
export const EXPORT_ENTRANCE_PIXELS = 12_000_000;

/** Lo que lleva el nodo de un texto que entra para pintarse. */
interface TextEntrancePaint
  extends Omit<TextEntranceView, "isSharp">, SheetStyle {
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

/** Cuándo queda quieto el texto de un nodo que está entrando, en segundos. */
export const entranceEndOf = (shape: Shape) =>
  entranceOf(shape)?.layout.timing.endsAt ?? 0;

/** El fondo de cada línea mientras el texto entra y la caja crece con él. */
export const growingRows: ChangeRows = (rows, text) => {
  const entrance = entranceOf(text);
  if (!entrance) return rows;
  const { layout, paint } = entrance;
  return growRows(rows, layout, text.padding(), paint.seconds());
};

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

const RESTING: PiecePose = {};

/** Un fotograma de la entrada. */
interface PaintedFrame extends EntranceFrame {
  native: CanvasRenderingContext2D;
  layout: EntranceLayout;
  sheet: EntranceSheet;
  seconds: number;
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
  /** Lo que se copia de más alrededor de cada dibujo, en píxeles de la hoja. */
  spread: number;
}

const layerCopies = (
  shape: Shape,
  { layers: { shadow, stroke, fill }, spread, shadowShift }: EntranceSheet,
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
      spread,
    },
    stroke: stroke && { canvas: stroke, matrix, spread: 0 },
    fill: fill && { canvas: fill, matrix, spread: 0 },
  };
};

/** El trozo de una línea entre dos sitios del nodo; sin uno, hasta su borde. */
interface LinePart {
  from?: number;
  until?: number;
}

const WHOLE_LINE: LinePart = {};

/** Los dos trozos de una línea: lo de antes de la pieza `index` y el resto. */
const splitLine = (
  { runs, pieces }: EntranceLayout,
  run: number,
  index: number
): { before: LinePart; after: LinePart } => {
  const { isRightToLeft } = runs[run];
  const [leftPiece, rightPiece] = isRightToLeft
    ? [pieces[index], pieces[index - 1]]
    : [pieces[index - 1], pieces[index]];
  const cut = (leftPiece.x + leftPiece.width + rightPiece.x) / 2;
  return isRightToLeft
    ? { before: { from: cut }, after: { until: cut } }
    : { before: { until: cut }, after: { from: cut } };
};

/** Copia una línea, entera o solo `part`. */
const paintLine = (
  { native, layout, sheet, opacity }: PaintedFrame,
  { canvas, matrix, spread }: LayerCopy,
  run: number,
  { from, until }: LinePart = WHOLE_LINE,
  lineOpacity = 1
) => {
  const { x, baseline } = layout.runs[run];
  const { left, top, slot, width, height } = sheet.runs[run];
  const { scale } = sheet;
  const fromX = x + left;
  const toPixels = (value: number) => Math.round((value - fromX) * scale);
  const start = from === undefined ? -spread : toPixels(from);
  const end = until === undefined ? width + spread : toPixels(until);
  const pixels = [
    slot.x + start,
    slot.y - spread,
    end - start,
    height + 2 * spread,
  ] as const;
  native.globalAlpha = opacity * lineOpacity;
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
    native.drawImage(canvas, ...pixels, start, -spread, pixels[2], pixels[3]);
    return;
  }
  native.setTransform(matrix);
  native.drawImage(
    canvas,
    ...pixels,
    fromX + start / scale,
    baseline + top - spread / scale,
    pixels[2] / scale,
    pixels[3] / scale
  );
};

/**
 * Copia una pieza, como está en su camino. `density` son los píxeles de la
 * capa por cada uno de la hoja.
 */
const paintPiece = (
  { native, layout, sheet, fontSize, opacity }: PaintedFrame,
  { canvas, matrix, spread }: LayerCopy,
  index: number,
  pose: PiecePose,
  pieceOpacity = (pose.opacity ?? 1) * (1 - (pose.blur ?? 0)),
  density = 1
) => {
  const { x, baseline, width: advance } = layout.pieces[index];
  const { left, top, slot, width, height } = sheet.pieces[index];
  const { scale } = sheet;
  const poseY = (pose.y ?? 0) * fontSize;
  const copiedWidth = width + 2 * spread;
  // Lo que queda por debajo de `visibleBelow` no se ve (sale de detrás).
  const visible =
    pose.visibleBelow === undefined
      ? Infinity
      : (pose.visibleBelow * fontSize - poseY - top) * scale + spread;
  const copiedHeight = Math.min(height + 2 * spread, visible);
  if (copiedHeight <= 0 || pieceOpacity <= 0) return;

  const pivotX = advance / 2;
  const pivotY = pose.isOnBaseline ? 0 : -LETTER_MIDDLE * fontSize;
  native.globalAlpha = opacity * pieceOpacity;
  native.setTransform(matrix);
  native.translate(
    x + pivotX + (pose.x ?? 0) * fontSize,
    baseline + pivotY + poseY
  );
  native.rotate(((pose.rotation ?? 0) * Math.PI) / 180);
  native.scale(pose.scaleX ?? 1, pose.scaleY ?? 1);
  native.drawImage(
    canvas,
    (slot.x - spread) * density,
    (slot.y - spread) * density,
    copiedWidth * density,
    copiedHeight * density,
    left - pivotX - spread / scale,
    top - pivotY - spread / scale,
    copiedWidth / scale,
    copiedHeight / scale
  );
};

/** Copia lo que ya llegó de una línea, de una vez, y las piezas de camino. */
const paintRun = (
  frame: PaintedFrame,
  layer: LayerCopy,
  run: number,
  { isScrambled }: TextAnimationTraits
) => {
  const { layout, poses, arrivedCount } = frame;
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
    paintLine(frame, layer, run, splitLine(layout, run, lastArrived).before);
  }
  const movingCount = isScrambled ? 0 : poses.length;
  const shownEnd = Math.min(end, arrivedCount + movingCount);
  for (let index = Math.max(first, lastArrived); index < shownEnd; index++) {
    const pose = index < arrivedCount ? RESTING : poses[index - arrivedCount];
    paintPiece(frame, layer, index, pose);
  }
};

/** Copia, tenue, lo que aún no ha llegado de una línea. */
const paintWaiting = (
  frame: PaintedFrame,
  layer: LayerCopy,
  run: number,
  opacity: number
) => {
  const { layout, arrivedCount } = frame;
  const { first, end } = layout.runs[run];
  if (arrivedCount >= end) return;
  const part =
    arrivedCount > first
      ? splitLine(layout, run, arrivedCount).after
      : WHOLE_LINE;
  paintLine(frame, layer, run, part, opacity);
};

/** Copia las piezas de camino desenfocadas, debajo de las nítidas. */
const paintSoftPieces = (
  frame: PaintedFrame,
  canvas: HTMLCanvasElement,
  matrix: DOMMatrix
) => {
  const copy = { canvas, matrix, spread: frame.sheet.spread };
  frame.poses.forEach((pose, index) => {
    const { opacity = 1, blur = 0 } = pose;
    const softOpacity = opacity * Math.min(1, 1.5 * blur);
    const piece = frame.arrivedCount + index;
    paintPiece(frame, copy, piece, pose, softOpacity, SOFT_DENSITY);
  });
};

const fillStyleOf = (context: Context, shape: Shape) =>
  (context as SceneContext)._getFillStyle(shape) as string | CanvasGradient;

/** El tamaño de los signos al azar: muchos son más anchos que una letra. */
const SIGN_SIZE = 0.8;

/** Escribe signos al azar en el sitio de las letras de camino. */
const paintSigns = (context: Context, shape: Shape, frame: PaintedFrame) => {
  const { native, layout, progress, poses, arrivedCount, fontSize } = frame;
  const signSize = SIGN_SIZE * fontSize;
  native.font = layout.font.replace(/[\d.]+px/, `${signSize}px`);
  native.textAlign = "center";
  native.fillStyle = fillStyleOf(context, shape);
  progress.forEach((value, index) => {
    const pieceIndex = arrivedCount + index;
    const { text, x, baseline, width } = layout.pieces[pieceIndex];
    const signs = stringToArray(text).map((letter, position) =>
      letter.trim() ? scrambledSign(value, pieceIndex, position) : letter
    );
    native.globalAlpha = frame.opacity * (poses[index].opacity ?? 1);
    native.fillText(
      signs.join(""),
      x + width / 2,
      baseline - LETTER_MIDDLE * (fontSize - signSize),
      // En una letra estrecha se aprieta: no se monta en las de al lado.
      width
    );
  });
};

/** El cursor de Máquina de escribir, tras la última letra. */
const paintCursor = (context: Context, shape: Shape, frame: PaintedFrame) => {
  const { native, layout, arrivedCount, fontSize, seconds } = frame;
  const { runs, pieces, timing } = layout;
  // Mientras escribe está fijo; al terminar, parpadea.
  const sinceArrived = Math.max(0, seconds - timing.arrivedAt);
  if (Math.floor(sinceArrived / CURSOR_BLINK_SECONDS) % 2 !== 0) return;
  // Tras la última que llegó; al principio, donde empieza la primera.
  const hasArrived = arrivedCount > 0;
  const index = hasArrived ? arrivedCount - 1 : 0;
  const { x, baseline, width } = pieces[index];
  const isRightToLeft = runs.some(
    (run) => run.isRightToLeft && run.first <= index && index < run.end
  );
  const edge = hasArrived === isRightToLeft ? x : x + width;
  const cursorWidth = 0.07 * fontSize;
  const gap = 0.05 * fontSize;
  native.fillStyle = fillStyleOf(context, shape);
  native.fillRect(
    isRightToLeft ? edge - gap - cursorWidth : edge + gap,
    baseline - 0.85 * fontSize,
    cursorWidth,
    fontSize
  );
};

/** `matrix` movida por el golpe de la última pieza que cayó. */
const shakenMatrix = (
  matrix: DOMMatrix,
  { layout, arrivedCount, seconds, fontSize }: PaintedFrame
) => {
  const { starts, pieceSeconds } = layout.timing;
  let sinceHit = -1;
  for (
    let index = Math.max(0, arrivedCount - 1);
    index < starts.length && seconds >= starts[index] + pieceSeconds / 2;
    index++
  ) {
    sinceHit = seconds - starts[index] - pieceSeconds / 2;
  }
  const { x, y } = shakeAfter(sinceHit);
  return matrix.translate(x * fontSize, y * fontSize);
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

/** El dibujo (`sceneFunc`) de un texto que entra, o de sus letras si tiene filtro. */
export const drawEnteringText: SceneFunc = (context, shape) => {
  const entrance = entranceOf(shape);
  if (!entrance) return;
  const { layout, paint } = entrance;
  const native = context._context;
  const isLayerCanvas =
    native.canvas === shape.getLayer()?.getNativeCanvasElement();
  const stillMatrix = native.getTransform();
  const sheet = sheetFor(shape, entrance, stillMatrix, isLayerCanvas);
  if (!sheet) return;

  const traits = TEXT_ANIMATION_TRAITS[paint.animation.id];
  const seconds = paint.seconds();
  const { arrivedCount, progress } = entranceFrameAt(layout.timing, seconds);
  const frame: PaintedFrame = {
    native,
    layout,
    sheet,
    seconds,
    arrivedCount,
    progress,
    poses: progress.map((value, index) =>
      traits.pose(value, arrivedCount + index)
    ),
    fontSize: layout.fontSize,
    opacity: native.globalAlpha,
  };
  const matrix = traits.shakes ? shakenMatrix(stillMatrix, frame) : stillMatrix;
  const copies = layerCopies(shape, sheet, matrix);
  const { soft } = sheet.layers;

  native.save();
  if (soft) paintSoftPieces(frame, soft, matrix);
  for (const layers of passesOf(paint)) {
    for (let run = 0; run < layout.runs.length; run++) {
      for (const layer of layers) {
        const copy = copies[layer];
        if (!copy) continue;
        if (traits.waitingOpacity) {
          paintWaiting(frame, copy, run, traits.waitingOpacity);
        }
        paintRun(frame, copy, run, traits);
      }
    }
  }
  native.restore();

  native.save();
  if (traits.isScrambled) paintSigns(context, shape, frame);
  if (traits.isTyped && seconds < layout.timing.endsAt) {
    paintCursor(context, shape, frame);
  }
  native.restore();
};

/**
 * Los atributos de Konva que cambian mientras un texto entra. La sombra no la
 * pone Konva: va en la hoja, y se copia con cada pieza.
 */
export const enteringTextConfig = (
  {
    fontSize,
    stroke,
    shadow,
    gradient,
  }: Pick<TextStyle, "fontSize" | "stroke" | "shadow" | "gradient">,
  animation: TextAnimation,
  drawText: SceneFunc,
  { seconds, maxPixels, isSharp = false }: TextEntranceView
) => {
  const paint: TextEntrancePaint = {
    animation,
    seconds,
    maxPixels,
    isSharp,
    drawText,
    hasGradient: gradient !== null,
    hasStroke: stroke.isEnabled,
    hasShadow: shadow.isEnabled,
    blurSigma: (TEXT_ANIMATION_TRAITS[animation.id].blurSigma ?? 0) * fontSize,
  };
  return { [ENTRANCE_ATTR]: paint, shadowEnabled: false };
};
