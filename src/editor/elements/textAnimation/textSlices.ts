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
 * Si toda la línea va de derecha a izquierda: solo lleva letras así y
 * espacios. Con algo que va al revés (una palabra en español, un punto al
 * final), lo que mide el principio no dice dónde se pinta lo siguiente.
 */
export const isAllRightToLeft = (line: string) =>
  [...line].every((letter) => /\s/.test(letter) || isRightToLeft(letter));

/**
 * Parte una línea en lo que entra de una vez. Los espacios no son de ninguna
 * pieza. Un emoji hecho de varios (una familia, una bandera) no se parte.
 *
 * Lo que se escribe de derecha a izquierda va por palabras enteras: sus letras
 * se unen. Si se mezcla con otra cosa, la línea entra entera.
 */
export const sliceLine = (
  line: string,
  unit: TextAnimationUnit
): TextSlice[] => {
  if (!line.trim()) return [];
  const isMixed = isRightToLeft(line) && !isAllRightToLeft(line);
  if (unit === "line" || isMixed) return [{ text: line, start: 0 }];
  const words = [...line.matchAll(/\S+/g)].map(({ 0: text, index }) => ({
    text,
    start: index,
  }));
  if (unit === "word" || isRightToLeft(line)) return words;
  return words.flatMap((word) => {
    let start = word.start;
    return stringToArray(word.text).map((text) => {
      const slice = { text, start };
      start += text.length;
      return slice;
    });
  });
};
