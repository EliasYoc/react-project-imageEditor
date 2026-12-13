import type { Container } from "konva/lib/Container";
import type { Node as KonvaNode } from "konva/lib/Node";
import type { EditorElement, Point } from "../model/types";

/**
 * ¿Está el punto (en el área del lienzo) sobre el nodo, tal como se ve? Se
 * lleva el punto a las coordenadas del propio nodo y se mira su caja: así
 * cuenta su giro y su escala, no solo el rectángulo que lo rodea.
 */
const isOnNode = (node: KonvaNode, point: Point) => {
  const local = node.getAbsoluteTransform().copy().invert().point(point);
  const box = node.getClientRect({ skipTransform: true, skipShadow: true });
  return (
    local.x >= box.x &&
    local.x <= box.x + box.width &&
    local.y >= box.y &&
    local.y <= box.y + box.height
  );
};

/**
 * El id del elemento de más arriba bajo un punto del área del lienzo, o null.
 *
 * En modo Dibujar los nodos no escuchan el puntero, así que Konva no sabe
 * cuál hay debajo: se busca el nodo de cada elemento (su `id` es el del
 * elemento) y se mira su caja. Un elemento sin nodo (una imagen que aún se
 * abre) o oculto no cuenta.
 */
export const elementAtPoint = (
  root: Container,
  elements: readonly EditorElement[],
  point: Point
): string | null => {
  const topFirst = [...elements].sort((a, b) => b.zIndex - a.zIndex);
  for (const { id } of topFirst) {
    const node = root.findOne((candidate: KonvaNode) => candidate.id() === id);
    if (node?.isVisible() && isOnNode(node, point)) return id;
  }
  return null;
};
