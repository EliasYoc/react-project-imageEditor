import { editedTextPosition } from "../../elements/textEditorBox";
import { measureTextBox } from "../../elements/textMeasure";
import { maxTextWidth } from "../../elements/textWidth";
import type { Point, TextElement } from "../../model/types";
import { editorStore } from "../../store/editorStore";

/**
 * Guarda lo escrito en un texto recién creado, con su esquina en `position`.
 *
 * Se pone también en los pasos del historial que dejó al cambiarle el estilo
 * mientras se escribía, en los que aún estaba vacío. Con cada estilo mide
 * distinto: la esquina se mueve para que el centro sea siempre el mismo.
 */
export const saveNewText = (
  element: TextElement,
  text: string,
  position: Point
) => {
  const { canvasSize, fillNewText } = editorStore.getState();
  const maxWidth = maxTextWidth(canvasSize);
  const saved = { ...element, ...position, text };
  const savedSize = measureTextBox(saved, maxWidth);
  fillNewText(element.id, (version) => ({
    text,
    ...editedTextPosition(
      saved,
      savedSize,
      measureTextBox({ ...version, text }, maxWidth)
    ),
  }));
};
