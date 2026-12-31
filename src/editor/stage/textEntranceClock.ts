import { useStore } from "zustand";
import { createStore } from "zustand/vanilla";
import { isTextElement, textAnimationOf } from "../model/types";
import { editorStore } from "../store/editorStore";
import { selectElements } from "../store/selectors";
import { currentAnimationTime, isPageClockPaused } from "./animationClock";

/*
 * Cuándo entra en el lienzo un texto con animación, y por qué segundo va.
 * Mientras no entra ninguno, los textos se ven enteros.
 */

/** La entrada que se está viendo, desde que se elige una animación. */
interface EntrancePreview {
  textId: string | null;
  /** Cuándo empezó, en el reloj de la página (null: aún no se ha pintado). */
  startedAt: number | null;
}

const NO_PREVIEW: EntrancePreview = { textId: null, startedAt: null };

const previewStore = createStore<EntrancePreview>()(() => NO_PREVIEW);

const canEnter = (textId: string) =>
  selectElements(editorStore.getState()).some(
    (element) =>
      element.id === textId &&
      isTextElement(element) &&
      textAnimationOf(element) !== null
  );

/**
 * Hace entrar un texto una vez, desde el principio. Sin animación, o con las
 * animaciones en pausa (un panel abierto), se queda como está; y si se estaba
 * viendo entrar, termina.
 */
export const playTextEntrance = (textId: string) => {
  if (!isPageClockPaused() && canEnter(textId)) {
    previewStore.setState({ textId, startedAt: null });
  } else {
    stopTextEntrance(textId);
  }
};

/** Da por terminada la entrada de un texto, si es la que se está viendo. */
export const stopTextEntrance = (textId: string) => {
  if (previewStore.getState().textId === textId) {
    previewStore.setState(NO_PREVIEW);
  }
};

/** Si se está viendo entrar algún texto. */
export const isTextEntrancePlaying = () =>
  previewStore.getState().textId !== null;

export const useIsTextEntering = (textId: string) =>
  useStore(previewStore, (state) => state.textId === textId);

/**
 * Por qué segundo va la entrada que se está viendo; null si aún no se ha
 * pintado ningún fotograma.
 */
export const textEntranceSeconds = () => {
  const { startedAt } = previewStore.getState();
  return startedAt === null ? null : currentAnimationTime(null) - startedAt;
};

/** Si los textos que entran se pintan enteros (ver `drawWithCompleteTexts`). */
let areTextsComplete = false;

/** Hace un dibujo de una vez (una miniatura) con los textos enteros, no a medio entrar. */
export const drawWithCompleteTexts = <Result>(draw: () => Result): Result => {
  areTextsComplete = true;
  try {
    return draw();
  } finally {
    areTextsComplete = false;
  }
};

/**
 * El segundo que se pinta; `Infinity`, si el texto se ve entero. El tiempo
 * empieza a contar al pedirlo por primera vez: preparar un texto largo tarda, y
 * se comería el principio.
 */
export const paintedTextEntranceSeconds = () => {
  if (areTextsComplete || !isTextEntrancePlaying()) return Infinity;
  const seconds = textEntranceSeconds();
  if (seconds !== null) return seconds;
  previewStore.setState({ startedAt: currentAnimationTime(null) });
  return 0;
};
