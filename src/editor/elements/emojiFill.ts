import type { Context } from "konva/lib/Context";
import type { SceneFunc, TextPainter } from "./konvaText";

/** Un trozo seguido de una línea: solo emojis, o solo lo demás. */
interface EmojiRun {
  text: string;
  /** Dónde empieza en la línea. */
  start: number;
  isEmoji: boolean;
}

/**
 * Uno o varios emojis seguidos, enteros: con su tono de piel, unidos (una
 * familia), una bandera o un número en su caja. Quedan fuera los símbolos que
 * se escriben como una letra (©, o un corazón sin color).
 */
const EMOJIS =
  /(?:(?:\p{Emoji_Presentation}(?!\uFE0E)|\p{Emoji}(?:\uFE0F|(?=\p{Emoji_Modifier})))(?:\uFE0F|\u20E3|\p{Emoji_Modifier}|[\u{E0020}-\u{E007F}]|\u200D\p{Emoji})*)+/gu;

/** Letras hebreas y árabes. */
const RIGHT_TO_LEFT = /[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFC]/;

/** Si la línea lleva algo que se escribe de derecha a izquierda. */
export const isRightToLeft = (line: string) => RIGHT_TO_LEFT.test(line);

/**
 * Separa los emojis de una línea del resto. Una línea que se escribe de
 * derecha a izquierda va entera: ahí, lo que mide el principio no dice dónde
 * se pinta lo siguiente.
 */
export const splitEmojis = (line: string): EmojiRun[] => {
  const runs: EmojiRun[] = [];
  const addRun = (start: number, end: number, isEmoji: boolean) => {
    if (end > start)
      runs.push({ text: line.slice(start, end), start, isEmoji });
  };
  let end = 0;
  if (!isRightToLeft(line)) {
    for (const { 0: emojis, index } of line.matchAll(EMOJIS)) {
      addRun(end, index, false);
      end = index + emojis.length;
      addRun(index, end, true);
    }
  }
  addRun(end, line.length, false);
  return runs;
};

/**
 * Los emojis tienen sus propios colores: del color de relleno solo cuenta que
 * sea opaco.
 */
const EMOJI_FILL = "#000";

/**
 * Escribe una línea con el degradado ya puesto, con los emojis aparte. Con un
 * degradado, Safari (y todo el iPhone) usa la línea entera como plantilla y la
 * rellena: los emojis salían como siluetas del color del degradado
 * (`drawTextUnchecked`, en `CanvasRenderingContext2DBase.cpp` de WebKit). En
 * los demás navegadores se ve igual que de una vez.
 */
export const fillKeepingEmojis = (
  context: Context,
  line: string,
  left: number,
  y: number
) => {
  const gradient = context.fillStyle;
  for (const run of splitEmojis(line)) {
    const x = left + context.measureText(line.slice(0, run.start)).width;
    context.setAttr("fillStyle", run.isEmoji ? EMOJI_FILL : gradient);
    context.fillText(run.text, x, y);
  }
  context.setAttr("fillStyle", gradient);
};

/** El dibujo de un texto con degradado (ver `fillKeepingEmojis`). */
export const drawTextKeepingEmojis: SceneFunc = (context, shape) => {
  const text = shape as unknown as TextPainter;
  text._fillFunc = () =>
    fillKeepingEmojis(
      context,
      text._partialText,
      text._partialTextX,
      text._partialTextY
    );
  text._sceneFunc(context);
  // Vuelve a ser la de Konva: el nodo es el mismo si se quita el degradado.
  delete text._fillFunc;
};
