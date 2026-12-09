import type { EditorElement } from "./types";

/** Los dos extremos del orden de los elementos: delante o detrás de todos. */
export type StackEdge = "front" | "back";

/**
 * El elemento ya está delante (o detrás) de todos los demás. Con un solo
 * elemento, está en los dos extremos.
 */
export const isAtStackEdge = (
  elements: readonly EditorElement[],
  element: EditorElement,
  edge: StackEdge
) =>
  elements.every(
    (other) =>
      other.id === element.id ||
      (edge === "front"
        ? other.zIndex < element.zIndex
        : other.zIndex > element.zIndex)
  );

/** El zIndex que pone a un elemento delante (o detrás) de `others`. */
export const zIndexAtStackEdge = (
  others: readonly EditorElement[],
  edge: StackEdge
) => {
  const zIndexes = others.map((other) => other.zIndex);
  return edge === "front"
    ? Math.max(...zIndexes) + 1
    : Math.min(...zIndexes) - 1;
};
