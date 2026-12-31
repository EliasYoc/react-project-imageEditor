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
import type { EntranceTiming } from "./entranceTiming";

/** Los tiempos de un texto que entra, y con qué se midieron. */
interface MeasuredTiming {
  maxWidth: number;
  isFontReady: boolean;
  timing: EntranceTiming;
}

/** Medir un texto largo cuesta, y se pregunta en cada fotograma. */
const measuredTimings = new WeakMap<TextElement, MeasuredTiming>();

/**
 * Cuándo entra cada pieza de un texto; null si no tiene animación. Depende de
 * sus líneas, así que hay que medirlo.
 */
export const textEntranceTiming = (
  element: TextElement,
  canvasSize: Size
): EntranceTiming | null => {
  const animation = textAnimationOf(element);
  if (!animation) return null;
  const maxWidth = maxTextWidth(canvasSize);
  const isReady = isFontReady(element.fontId, element.fontWeight);
  const measured = measuredTimings.get(element);
  if (measured?.maxWidth === maxWidth && measured.isFontReady === isReady) {
    return measured.timing;
  }
  const { label, text } = createTextLabel(element, maxWidth);
  const { timing } = layoutEntrance(text, drawSpacedText, animation);
  label.destroy();
  measuredTimings.set(element, { maxWidth, isFontReady: isReady, timing });
  return timing;
};

/**
 * Cuándo queda quieto un texto que entra, en segundos desde que empieza; 0, si
 * no tiene animación.
 */
export const textEntranceEnd = (element: TextElement, canvasSize: Size) =>
  textEntranceTiming(element, canvasSize)?.endsAt ?? 0;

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
