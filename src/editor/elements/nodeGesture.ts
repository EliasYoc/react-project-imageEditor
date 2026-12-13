import type { Node } from "konva/lib/Node";

/**
 * El nodo que está moviendo un gesto (arrastrarlo, el marco de selección o
 * pellizcarlo), mientras dura; null si ninguno. Se lee al dibujar, fuera de
 * React, como la posición del nodo durante el gesto.
 *
 * Se guarda el nodo y no el id del elemento: si React crea el nodo de nuevo
 * a mitad del gesto, el nuevo ya no cuenta como movido.
 */
let movingNode: Node | null = null;

export const startNodeGesture = (node: Node) => {
  movingNode = node;
};

/**
 * Termina el gesto de `node` y vuelve a dibujar su capa: lo que se dibujaba
 * de otra forma durante el gesto (el fondo líquido) vuelve a como es.
 */
export const endNodeGesture = (node: Node) => {
  if (movingNode === node) movingNode = null;
  node.getLayer()?.batchDraw();
};

export const isNodeInGesture = (node: Node) => movingNode === node;
