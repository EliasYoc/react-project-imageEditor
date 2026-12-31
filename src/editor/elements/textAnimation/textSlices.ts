import { stringToArray } from "konva/lib/shapes/Text";
import type { TextAnimationUnit } from "../../model/types";
import { isRightToLeft } from "../emojiFill";

/** Un trozo de una línea que entra de una vez. */
export interface TextSlice {
  text: string;
  /** Dónde empieza en la línea. */
  start: number;
}

/** Las letras de un texto, sin los espacios. Un emoji cuenta como una. */
export const countLetters = (text: string) =>
  stringToArray(text.replace(/\s+/g, "")).length;

/**
 * Parte una línea en lo que entra de una vez. Los espacios no son de ninguna
 * pieza. Un emoji hecho de varios (una familia, una bandera) no se parte.
 *
 * Una línea que se escribe de derecha a izquierda entra entera: sus letras van
 * unidas, y lo que mide el principio no dice dónde se pinta lo siguiente.
 */
export const sliceLine = (
  line: string,
  unit: TextAnimationUnit
): TextSlice[] => {
  if (!line.trim()) return [];
  if (unit === "line" || isRightToLeft(line)) return [{ text: line, start: 0 }];
  const words = [...line.matchAll(/\S+/g)].map(({ 0: text, index }) => ({
    text,
    start: index,
  }));
  if (unit === "word") return words;
  return words.flatMap((word) => {
    let start = word.start;
    return stringToArray(word.text).map((text) => {
      const slice = { text, start };
      start += text.length;
      return slice;
    });
  });
};
