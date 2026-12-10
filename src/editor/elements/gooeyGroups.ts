import { MAX_GOOEY_BOXES } from "../engine/gooey/gooeyGeometry";
import {
  isGooeyText,
  type EditorElement,
  type TextElement,
} from "../model/types";

/**
 * Cuántos textos funde como mucho un grupo (las cajas que admite el shader).
 * Con más, se reparten en grupos por orden de capas.
 */
export const MAX_GOOEY_GROUP_SIZE = MAX_GOOEY_BOXES;

/**
 * Lo que se pinta, en orden de capas: un elemento suelto, o un texto con
 * «Fondo líquido» y el grupo de textos con el que se funde su caja.
 */
export type DrawItem =
  | { kind: "element"; element: EditorElement }
  | { kind: "gooeyText"; text: TextElement; group: readonly TextElement[] };

/** Los trozos de `texts`, de `MAX_GOOEY_GROUP_SIZE` como mucho. */
const splitBySize = (texts: readonly TextElement[]) => {
  const pieces: TextElement[][] = [];
  for (let start = 0; start < texts.length; start += MAX_GOOEY_GROUP_SIZE) {
    pieces.push(texts.slice(start, start + MAX_GOOEY_GROUP_SIZE));
  }
  return pieces;
};

/**
 * Cómo se pintan los elementos (ya ordenados por capas, de abajo arriba):
 * todos los textos con «Fondo líquido» forman un grupo, aunque haya otros
 * elementos entre ellos (una imagen, un sticker o un texto sin el efecto), y
 * cada elemento conserva su sitio en el orden de capas.
 *
 * - Las cajas del grupo se funden donde se acercan, pero cada una se pinta a
 *   la altura de su texto (ver `gooeySceneFunc`): lo que está entre dos
 *   textos en el orden de capas queda encima de la caja de abajo y debajo de
 *   la de arriba, como sin el efecto.
 * - Con más de `MAX_GOOEY_GROUP_SIZE`, se reparten en grupos por orden de
 *   capas. Un grupo de un solo texto se pinta suelto, como siempre.
 */
export const gooeyDrawItems = (
  ordered: readonly EditorElement[]
): DrawItem[] => {
  const groups = splitBySize(ordered.filter(isGooeyText)).filter(
    (group) => group.length > 1
  );
  const groupOf = new Map<string, readonly TextElement[]>();
  for (const group of groups) {
    for (const text of group) groupOf.set(text.id, group);
  }
  return ordered.map((element): DrawItem => {
    const group = groupOf.get(element.id);
    return group && isGooeyText(element)
      ? { kind: "gooeyText", text: element, group }
      : { kind: "element", element };
  });
};
