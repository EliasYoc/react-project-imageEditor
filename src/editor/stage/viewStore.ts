import { useStore } from "zustand";
import { createStore } from "zustand/vanilla";
import {
  IDENTITY_VIEW,
  NO_INSETS,
  clampPan,
  fitView,
  panBy,
  screenToDocument,
  visibleArea,
  visibleDocumentSize,
  zoomAt,
  zoomLimits,
  type Insets,
  type View,
} from "../engine/viewport";
import type { Point, Size } from "../model/types";
import { editorStore } from "../store/editorStore";

/** Cuánto acercan/alejan los botones y los atajos de teclado. */
export const ZOOM_STEP = 1.25;

/**
 * Estado de la VISTA (no del documento): tamaño del área del lienzo y cómo se
 * muestra el documento en ella.
 *
 * Va en un store aparte porque cambia en cada frame del zoom y no forma parte
 * del dibujo: no se guarda en el historial ni ensucia las devtools del
 * documento.
 */
export interface ViewState {
  stageSize: Size;
  view: View;
  /**
   * La vista muestra el documento completo ("ajustar a pantalla"). Mientras
   * sea así, se vuelve a ajustar si cambia el tamaño de la ventana; si el
   * usuario hizo zoom, se respeta.
   */
  isFitted: boolean;
  /**
   * Bordes del área tapados por algo que flota encima (las barras y la hoja de
   * un panel): al ajustar, el documento los deja libres.
   */
  insets: Insets;
  setStageSize: (stageSize: Size) => void;
  /** Lo que tapan las barras. */
  setInsets: (insets: Insets) => void;
  /**
   * Lo que mide la hoja del panel abierto (0 al cerrarla). Va aparte de las
   * barras, que pueden cambiar mientras está abierta.
   */
  setSheetHeight: (height: number) => void;
  fitToScreen: () => void;
  /** Zoom manteniendo fijo un punto de la pantalla (cursor, dedos). */
  zoomAt: (screen: Point, factor: number) => void;
  /** Zoom respecto al centro de lo que se ve (botones y teclado). */
  zoomBy: (factor: number) => void;
  panBy: (dx: number, dy: number) => void;
  /** Vista calculada fuera (p. ej. el pellizco); se le aplican los límites. */
  setView: (view: View) => void;
}

const documentSize = () => editorStore.getState().canvasSize;

/** Límites de zoom de la vista: dependen del ajuste (y de lo que tapa la cabecera). */
export const selectZoomLimits = (state: ViewState) =>
  zoomLimits(state.stageSize, documentSize(), state.insets);

/** Centro de la pantalla del área del lienzo que no tapan los `insets`. */
export const visibleCenter = ({ stageSize, insets }: ViewState): Point => {
  const area = visibleArea(stageSize, insets);
  return { x: area.x + area.width / 2, y: area.y + area.height / 2 };
};

export const createViewStore = () =>
  createStore<ViewState>()((set, get) => {
    /** Aplica los límites de desplazamiento y marca la vista como libre. */
    const setFreeView = (view: View) =>
      set({
        view: clampPan(view, get().stageSize, documentSize()),
        isFitted: false,
      });

    let barInsets = NO_INSETS;
    let sheetHeight = 0;
    /** La hoja va encima de las barras de abajo: cuenta la más alta. */
    const applyInsets = () => {
      const bottom = Math.max(barInsets.bottom, sheetHeight);
      set({ insets: { ...barInsets, bottom } });
      if (get().isFitted) get().fitToScreen();
    };

    return {
      stageSize: { width: 0, height: 0 },
      view: IDENTITY_VIEW,
      isFitted: true,
      insets: NO_INSETS,

      setStageSize: (stageSize) => {
        set({ stageSize });
        if (get().isFitted) get().fitToScreen();
        else setFreeView(get().view);
      },

      setInsets: (insets) => {
        barInsets = insets;
        applyInsets();
      },

      setSheetHeight: (height) => {
        if (height === sheetHeight) return;
        sheetHeight = height;
        applyInsets();
      },

      fitToScreen: () =>
        set({
          view: fitView(get().stageSize, documentSize(), get().insets),
          isFitted: true,
        }),

      zoomAt: (screen, factor) => {
        setFreeView(
          zoomAt(get().view, screen, factor, selectZoomLimits(get()))
        );
      },

      zoomBy: (factor) => get().zoomAt(visibleCenter(get()), factor),

      panBy: (dx, dy) => setFreeView(panBy(get().view, dx, dy)),

      setView: (view) => setFreeView(view),
    };
  });

export const viewStore = createViewStore();

/**
 * Punto del documento que se ve en el centro de lo que no tapa la cabecera
 * (donde aparecen los elementos nuevos): con el documento ajustado, su
 * centro.
 */
export const documentPointAtViewCenter = (
  state: ViewState = viewStore.getState()
) => screenToDocument(visibleCenter(state), state.view);

/** Cuánto se ve ahora del documento (`visibleDocumentSize`). */
export const documentSizeInView = (
  state: ViewState = viewStore.getState()
): Size =>
  visibleDocumentSize(
    documentSize(),
    visibleArea(state.stageSize, state.insets),
    state.view.scale
  );

/**
 * Cuánto se separa un elemento nuevo del anterior (hacia abajo y a la
 * derecha), en píxeles de la pantalla: se ve igual con cualquier zoom.
 */
const CASCADE_OFFSET_PX = 24;

/**
 * La separación en cascada al duplicar un elemento o al insertar varios a la
 * vez, en píxeles del documento.
 */
export const cascadeOffset = (
  state: ViewState = viewStore.getState()
): Point => {
  const offset = CASCADE_OFFSET_PX / state.view.scale;
  return { x: offset, y: offset };
};

export const useViewStore = <T>(selector: (state: ViewState) => T): T =>
  useStore(viewStore, selector);
