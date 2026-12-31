import { SceneCanvas } from "konva/lib/Canvas";
import type { Shape } from "konva/lib/Shape";
import type { Text as KonvaText } from "konva/lib/shapes/Text";
import type { TextAnimation, TextAnimationUnit } from "../../model/types";
import { replaceRuns, type SceneFunc } from "../konvaText";
import {
  entranceTiming,
  entranceUnit,
  type EntranceTiming,
} from "./entranceTiming";
import { countLetters, isAllRightToLeft, sliceLine } from "./textSlices";

/** Hasta dónde llega lo escrito desde donde se escribe (su izquierda y su línea base). */
export interface InkBounds {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

/** Algo escrito en el texto. Las medidas van en las unidades del nodo. */
interface WrittenText {
  text: string;
  /** Su izquierda. */
  x: number;
  baseline: number;
  /** Lo que avanza la línea al escribirlo. */
  width: number;
  ink: InkBounds;
}

/** Lo que entra de una vez: una letra, una palabra o una línea. */
export type EntrancePiece = WrittenText;

/** Lo que Konva escribe de una vez: normalmente, una línea (ver `replaceRuns`). */
export interface EntranceRun extends WrittenText {
  /** Sus piezas: desde `first` hasta antes de `end`. */
  first: number;
  end: number;
  /** Sus piezas van de derecha a izquierda. */
  isRightToLeft: boolean;
}

/** Dónde va y cuándo entra cada pieza de un texto. */
export interface EntranceLayout {
  /** Por dónde entra: qué son sus piezas. */
  unit: TextAnimationUnit;
  fontSize: number;
  /** La fuente con la que lo escribe Konva, como en CSS. */
  font: string;
  runs: EntranceRun[];
  pieces: EntrancePiece[];
  timing: EntranceTiming;
}

/** El centro de las letras, sobre su línea base, en tamaños de letra. */
export const LETTER_MIDDLE = 0.35;

/**
 * Lo que ocupa como poco una letra sobre su línea y debajo, en tamaños de
 * letra. Lo que mide el navegador no siempre cuenta bien los emojis.
 */
const MIN_ASCENT = 0.8;
const MIN_DESCENT = 0.2;

/** Donde se mide el texto: no se pinta nada en él. */
let measuringCanvas: SceneCanvas | null = null;

/**
 * Mide las piezas de un texto. Las coloca Konva: se le pide que pinte el texto
 * y se apunta dónde iba a escribir cada línea (`replaceRuns`), así que caen
 * donde estarán al terminar.
 */
export const layoutEntrance = (
  shape: Shape,
  drawText: SceneFunc,
  animation: TextAnimation
): EntranceLayout => {
  measuringCanvas ??= new SceneCanvas({ width: 1, height: 1, pixelRatio: 1 });
  const context = measuringCanvas.getContext();
  const native = context._context;
  const text = shape as KonvaText;
  const fontSize = text.fontSize();
  const unit = entranceUnit(animation, countLetters(text.text()));
  const runs: EntranceRun[] = [];
  const pieces: EntrancePiece[] = [];
  let font = "";

  const measure = (written: string, x: number, baseline: number) => {
    const metrics = native.measureText(written);
    return {
      text: written,
      x,
      baseline,
      width: metrics.width,
      ink: {
        left: -Math.max(0, metrics.actualBoundingBoxLeft),
        right: Math.max(metrics.width, metrics.actualBoundingBoxRight),
        top: -Math.max(MIN_ASCENT * fontSize, metrics.actualBoundingBoxAscent),
        bottom: Math.max(
          MIN_DESCENT * fontSize,
          metrics.actualBoundingBoxDescent
        ),
      },
    };
  };

  context.save();
  replaceRuns(context, shape, drawText, "fill", (run) => {
    const { e, f } = native.getTransform();
    const line = measure(run.text, e + run.x, f + run.y);
    const isRightToLeft = isAllRightToLeft(run.text);
    const first = pieces.length;
    font = native.font;
    for (const slice of sliceLine(run.text, unit)) {
      // Hasta el final de la pieza y hacia atrás: así cuenta lo que la fuente
      // la acerca a la letra anterior.
      const upToSlice = run.text.slice(0, slice.start + slice.text.length);
      const advance = native.measureText(upToSlice).width;
      const piece = measure(slice.text, 0, line.baseline);
      const x = isRightToLeft ? line.width - advance : advance - piece.width;
      pieces.push({ ...piece, x: line.x + x });
    }
    runs.push({ ...line, first, end: pieces.length, isRightToLeft });
  });
  context.restore();

  return {
    unit,
    fontSize,
    font,
    runs,
    pieces,
    timing: entranceTiming(
      pieces.map((piece) => piece.text),
      unit,
      animation
    ),
  };
};
