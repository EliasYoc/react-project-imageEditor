import { DESKTOP_QUERY } from "../../hooks/useMediaQuery";
import { fitView, type Insets } from "../engine/viewport";
import type { Point, Size } from "../model/types";
import { editorStore } from "../store/editorStore";
import {
  documentPointAtViewCenter,
  documentSizeInView,
  viewStore,
  type ViewState,
} from "./viewStore";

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

/** Cuánto ocupa un sticker nuevo (el clima, la hora, la fecha) del lado más corto de lo que se ve. */
export const NEW_STICKER_SHARE = 0.4;

/**
 * Lo que mide la hoja del panel en el móvil, de la ventana: la hoja compacta
 * llega al 55 % (`55dvh` en Panel.module.css).
 */
const SHEET_HEIGHT_SHARE = 0.55;

/** Lo que tapará el panel del sticker, que aún no está abierto. */
const panelRectWhenOpen = () => {
  const { innerWidth: width, innerHeight: height } = window;
  if (window.matchMedia(DESKTOP_QUERY).matches) {
    const panelWidth = parseFloat(
      getComputedStyle(document.documentElement).getPropertyValue(
        "--panel-width"
      )
    );
    return new DOMRect(width - panelWidth, 0, panelWidth, height);
  }
  const sheetHeight = height * SHEET_HEIGHT_SHARE;
  return new DOMRect(0, height - sheetHeight, width, sheetHeight);
};

/**
 * La vista que quedará junto al panel abierto. En el móvil, con el documento
 * ajustado a la pantalla, al abrirse la hoja se ajusta encima de ella
 * (`useSheetInset`): se ve entero.
 */
const viewWithPanelOpen = (): ViewState => {
  const state = viewStore.getState();
  const view = viewBesidePanel(state, panelRectWhenOpen());
  if (!state.isFitted || window.matchMedia(DESKTOP_QUERY).matches) return view;
  return {
    ...view,
    view: fitView(
      view.stageSize,
      editorStore.getState().canvasSize,
      view.insets
    ),
  };
};

/**
 * Dónde va un sticker nuevo que abre su panel: el punto del documento en el
 * centro de lo que se verá junto al panel, y el lado de su cuadrado (el
 * `NEW_STICKER_SHARE` del lado más corto de esa vista).
 */
export const newStickerSpot = () => {
  const view = viewWithPanelOpen();
  const visible = documentSizeInView(view);
  return {
    center: documentPointAtViewCenter(view),
    side: NEW_STICKER_SHARE * Math.min(visible.width, visible.height),
  };
};
