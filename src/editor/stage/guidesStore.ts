import type { Node as KonvaNode } from "konva/lib/Node";
import { useStore } from "zustand";
import { createStore } from "zustand/vanilla";
import { snapToDocument, type Magnet } from "../elements/snapping";
import { editorStore } from "../store/editorStore";
import { viewStore } from "./viewStore";

/**
 * El imán, en píxeles de pantalla. Con más `hold` cuesta menos alinear, pero el
 * elemento tarda más en soltarse de la línea; con menos `reach`, al soltarse
 * corre más para alcanzar al dedo.
 */
const SCREEN_MAGNET: Magnet = { hold: 4, reach: 16 };

/**
 * Guías del imán que se ven mientras se arrastra o se pellizca un elemento:
 * x de las verticales e y de las horizontales, en píxeles del documento.
 *
 * Va en un store porque el arrastre (en los nodos) y el pellizco (en el
 * lienzo) las cambian desde sitios distintos, y solo las dibuja la capa de
 * los elementos. Es estado de la vista, como `viewStore`.
 */
export interface GuidesState {
  vertical: number[];
  horizontal: number[];
}

const NO_GUIDES: GuidesState = { vertical: [], horizontal: [] };

const guidesStore = createStore<GuidesState>()(() => NO_GUIDES);

export const useGuidesStore = <T>(selector: (state: GuidesState) => T): T =>
  useStore(guidesStore, selector);

/**
 * Atrae el nodo a los bordes y al centro del documento si está cerca, y
 * muestra las guías de las líneas en las que queda. Se llama en cada movimiento del gesto.
 * El pellizco pasa `canSnapToEdges` en false: solo se pega al centro.
 */
export const snapNodeToDocument = (node: KonvaNode, canSnapToEdges = true) => {
  const layer = node.getLayer();
  if (!layer) return;
  const { scale } = viewStore.getState().view;
  const snap = snapToDocument(
    node.getClientRect({ relativeTo: layer }),
    editorStore.getState().canvasSize,
    { hold: SCREEN_MAGNET.hold / scale, reach: SCREEN_MAGNET.reach / scale },
    canSnapToEdges
  );
  if (snap.dx || snap.dy) {
    node.position({ x: node.x() + snap.dx, y: node.y() + snap.dy });
  }
  showGuides({ vertical: snap.vertical, horizontal: snap.horizontal });
};

const isSameLines = (a: number[], b: number[]) =>
  a.length === b.length && a.every((value, index) => value === b[index]);

/**
 * Solo cambia el store si cambian las guías: el gesto llama en cada
 * movimiento, y cada cambio vuelve a renderizar la capa de los elementos.
 */
const showGuides = (guides: GuidesState) => {
  const current = guidesStore.getState();
  if (
    isSameLines(current.vertical, guides.vertical) &&
    isSameLines(current.horizontal, guides.horizontal)
  ) {
    return;
  }
  guidesStore.setState(guides);
};

/** Al terminar el gesto, las guías desaparecen. */
export const hideGuides = () => guidesStore.setState(NO_GUIDES);
