import { MAX_GOOEY_BOXES } from "../engine/gooey/gooeyGeometry";
import {
  isTextElement,
  type EditorElement,
  type TextElement,
} from "../model/types";

/**
 * Cuántos textos funde como mucho un grupo (las cajas que admite el shader).
 * Más textos seguidos forman otro grupo.
 */
export const MAX_GOOEY_GROUP_SIZE = MAX_GOOEY_BOXES;

/** Lo que se pinta, en orden: un elemento suelto o un grupo de textos que se funden. */
export type DrawItem =
  | { kind: "element"; element: EditorElement }
  | { kind: "gooeyGroup"; texts: TextElement[] };

/** Un texto con caja de fondo y «Fondo líquido»: se puede fundir con otro. */
export const isGooeyText = (element: EditorElement): element is TextElement =>
  isTextElement(element) &&
  element.background.isEnabled &&
  element.background.isGooey;

/** Los trozos de `texts`, de `MAX_GOOEY_GROUP_SIZE` como mucho. */
const splitBySize = (texts: readonly TextElement[]) => {
  const pieces: TextElement[][] = [];
  for (let start = 0; start < texts.length; start += MAX_GOOEY_GROUP_SIZE) {
    pieces.push(texts.slice(start, start + MAX_GOOEY_GROUP_SIZE));
  }
  return pieces;
};

/** Un trozo de un solo texto se pinta suelto, como siempre. */
const toDrawItems = (texts: readonly TextElement[]): DrawItem[] =>
  splitBySize(texts).flatMap((piece): DrawItem[] =>
    piece.length === 1
      ? [{ kind: "element", element: piece[0] }]
      : [{ kind: "gooeyGroup", texts: piece }]
  );

/**
 * Cómo se pintan los elementos (ya ordenados por capas, de abajo arriba):
 * los textos con «Fondo líquido» que están SEGUIDOS en el orden de capas
 * forman un grupo, y el resto va suelto.
 *
 * - Solo se funden los seguidos: una imagen (o un texto sin el efecto) entre
 *   dos textos los separa, y así la imagen los sigue tapando o quedando debajo
 *   como antes.
 * - En un grupo se pintan primero todas las cajas, juntas y en el lugar del
 *   texto de más abajo, y después las letras de cada texto. Así ninguna caja
 *   del grupo tapa las letras de otro texto.
 */
export const gooeyDrawItems = (
  ordered: readonly EditorElement[]
): DrawItem[] => {
  const items: DrawItem[] = [];
  let pending: TextElement[] = [];
  const flushPending = () => {
    items.push(...toDrawItems(pending));
    pending = [];
  };
  for (const element of ordered) {
    if (isGooeyText(element)) {
      pending.push(element);
    } else {
      flushPending();
      items.push({ kind: "element", element });
    }
  }
  flushPending();
  return items;
};
