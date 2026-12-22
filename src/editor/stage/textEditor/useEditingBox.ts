import { useLayoutEffect, useState, type RefObject } from "react";
import { useVisualViewport } from "../../../hooks/useVisualViewport";
import { textEditingBox, textEditingScale } from "../../elements/textEditorBox";
import { visibleArea, visibleDocumentSize } from "../../engine/viewport";
import { defaultFontSize } from "../../model/factories";
import type { Size, TextElement } from "../../model/types";
import { useEditorStore } from "../../store/editorStore";
import { useViewStore } from "../viewStore";

/**
 * Dónde y a qué escala se ve el editor (`textEditingBox`): se abre al tamaño
 * de un texto nuevo, centrado en la zona libre del lienzo y un poco arriba, y
 * sin quedar debajo del teclado del móvil. Si mientras se escribe cambia el
 * tamaño de letra, crece o encoge con él.
 *
 * `contentSize` es el tamaño del textarea sin escalar (`useFitTextarea`).
 */
export const useEditingBox = (
  editorRef: RefObject<HTMLElement | null>,
  element: TextElement,
  contentSize: Size
) => {
  const view = useViewStore((state) => state.view);
  const stageSize = useViewStore((state) => state.stageSize);
  const insets = useViewStore((state) => state.insets);
  const canvasSize = useEditorStore((state) => state.canvasSize);
  const viewport = useVisualViewport();
  // La escala sale del tamaño de letra con que se abrió (`textEditingScale`).
  const [openingFontSize] = useState(element.fontSize);
  // Dónde empieza el área del lienzo en la ventana: la franja que se ve viene
  // en píxeles de la ventana y el editor se coloca en los del área.
  const [stageTop, setStageTop] = useState(0);

  useLayoutEffect(
    function measureStageTop() {
      const stage = editorRef.current?.offsetParent;
      if (stage) setStageTop(stage.getBoundingClientRect().top);
    },
    [editorRef]
  );

  const area = visibleArea(stageSize, insets);
  // El tamaño de un texto nuevo sale de lo que se ve del documento: con zoom,
  // el editor no se abre enorme.
  const newTextFontSize = defaultFontSize(
    visibleDocumentSize(canvasSize, area, view.scale),
    canvasSize
  );
  return textEditingBox(
    contentSize,
    textEditingScale(openingFontSize, newTextFontSize, view.scale),
    area,
    { top: viewport.top - stageTop, bottom: viewport.bottom - stageTop }
  );
};
