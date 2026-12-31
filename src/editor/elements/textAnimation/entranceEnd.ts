import {
  isTextElement,
  textAnimationOf,
  type EditorElement,
  type Size,
  type TextElement,
} from "../../model/types";
import { isFontReady } from "../fontLoader";
import { drawSpacedText } from "../nodeConfig";
import { createTextLabel } from "../textShape";
import { maxTextWidth } from "../textWidth";
import { layoutEntrance } from "./entranceLayout";

/** Cuándo termina de entrar un texto, y con qué se midió. */
interface MeasuredEnd {
  maxWidth: number;
  isFontReady: boolean;
  end: number;
}

/** Medir un texto largo cuesta, y se pregunta en cada fotograma. */
const measuredEnds = new WeakMap<TextElement, MeasuredEnd>();

/**
 * Cuándo queda quieto un texto que entra, en segundos desde que empieza; 0, si
 * no tiene animación. Depende de sus líneas, así que hay que medirlo.
 */
export const textEntranceEnd = (element: TextElement, canvasSize: Size) => {
  const animation = textAnimationOf(element);
  if (!animation) return 0;
  const maxWidth = maxTextWidth(canvasSize);
  const isReady = isFontReady(element.fontId, element.fontWeight);
  const measured = measuredEnds.get(element);
  if (measured?.maxWidth === maxWidth && measured.isFontReady === isReady) {
    return measured.end;
  }
  const { label, text } = createTextLabel(element, maxWidth);
  const { endsAt: end } = layoutEntrance(
    text,
    drawSpacedText,
    animation
  ).timing;
  label.destroy();
  measuredEnds.set(element, { maxWidth, isFontReady: isReady, end });
  return end;
};

/** Cuándo termina de entrar el último texto; 0, si no entra ninguno. */
export const lastEntranceEnd = (
  elements: readonly EditorElement[],
  canvasSize: Size
) =>
  elements
    .filter(isTextElement)
    .reduce(
      (last, text) => Math.max(last, textEntranceEnd(text, canvasSize)),
      0
    );
