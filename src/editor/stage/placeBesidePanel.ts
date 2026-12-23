import type { Insets } from "../engine/viewport";
import type { Point, Size } from "../model/types";
import type { ViewState } from "./viewStore";

const visibleSurface = ({ stageSize, insets }: ViewState) =>
  Math.max(0, stageSize.width - insets.left - insets.right) *
  Math.max(0, stageSize.height - insets.top - insets.bottom);

/**
 * La vista sin lo que tapa el panel abierto (`panel`, en píxeles de la
 * ventana): la hoja de abajo en el móvil o el panel de la derecha en el
 * escritorio, el que deje más lienzo a la vista. El lienzo empieza arriba a
 * la izquierda de la ventana (la cabecera va encima): sus píxeles son los de
 * la ventana.
 */
export const viewBesidePanel = (
  state: ViewState,
  panel: DOMRect
): ViewState => {
  const { width, height } = state.stageSize;
  const withInsets = (insets: Insets) => ({ ...state, insets });
  const above = withInsets({
    ...state.insets,
    bottom: Math.max(state.insets.bottom, height - panel.top),
  });
  const beside = withInsets({
    ...state.insets,
    right: Math.max(state.insets.right, width - panel.left),
  });
  return visibleSurface(above) >= visibleSurface(beside) ? above : beside;
};

/** El centro más cercano a `center` con el que una caja de `size` cabe en el documento. */
export const centerInsideDocument = (
  center: Point,
  size: Size,
  document: Size
) => {
  const clampAxis = (value: number, side: number, documentSide: number) =>
    side >= documentSide
      ? documentSide / 2
      : Math.min(documentSide - side / 2, Math.max(side / 2, value));
  return {
    x: clampAxis(center.x, size.width, document.width),
    y: clampAxis(center.y, size.height, document.height),
  };
};
