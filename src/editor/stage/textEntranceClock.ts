import { textEntranceEnd } from "../elements/textAnimation/entranceEnd";
import {
  isTextElement,
  textAnimationOf,
  type TextElement,
} from "../model/types";
import { editorStore } from "../store/editorStore";
import { selectElements } from "../store/selectors";
import { isPageClockPaused } from "./animationClock";
import {
  playEditorEntrance,
  stopEditorEntrance,
} from "./textEditor/editorEntranceStore";
import {
  markPreviewPainted,
  playingSeconds,
  playTextPreview,
  previewSeconds,
  stopCanvasPreview,
} from "./playbackClock";

/*
 * Por qué segundo de su entrada va cada texto con animación: el del video, el
 * del audio o el del ▶ de la barra o, al elegir una animación, el de ese texto
 * solo. Si no se reproduce nada, los textos se ven enteros.
 */

/**
 * Los textos que están entrando y el segundo de cada uno. Se mira una vez por
 * fotograma (`followTextEntrance`), para que todo lo que se pinta en él vaya a la
 * vez.
 */
const enteringSeconds = new Map<string, number>();

/** Se tocó el lienzo mientras entraban: enteros hasta que vuelva a empezar. */
let isSkipped = false;
let lastSeconds = 0;

/** El segundo del documento para los textos; null, si se ven enteros. */
const documentSeconds = () => {
  const seconds = playingSeconds(editorStore.getState());
  if (seconds === null || seconds < lastSeconds) isSkipped = false;
  lastSeconds = seconds ?? 0;
  return isSkipped ? null : seconds;
};

/**
 * Los textos que están entrando se ven enteros: al tocar el lienzo, ya se
 * pueden mover. Con un audio o un video, hasta que vuelva a empezar.
 */
export const endTextEntrances = () => {
  if (enteringSeconds.size === 0) return;
  stopCanvasPreview();
  isSkipped = playingSeconds(editorStore.getState()) !== null;
};

/**
 * Pone un texto en el segundo de su entrada que toca ahora. Devuelve si está
 * entrando; si no, se ve entero.
 */
export const followTextEntrance = (text: TextElement) => {
  const { canvasSize } = editorStore.getState();
  const seconds = previewSeconds(text.id) ?? documentSeconds();
  if (seconds === null || seconds >= textEntranceEnd(text, canvasSize)) {
    enteringSeconds.delete(text.id);
    return false;
  }
  enteringSeconds.set(text.id, seconds);
  return true;
};

/** El texto ya no está en el lienzo, o no se reproduce nada. */
export const leaveTextEntrance = (textId: string) => {
  enteringSeconds.delete(textId);
};

/** Cuántos textos están entrando. */
export const enteringTextCount = () => enteringSeconds.size;

const canEnter = (textId: string) =>
  selectElements(editorStore.getState()).some(
    (element) =>
      element.id === textId &&
      isTextElement(element) &&
      textAnimationOf(element) !== null
  );

/** Un texto deja de entrar en su vista previa, si es la que se está viendo. */
export const stopTextEntrance = (textId: string) => {
  stopEditorEntrance();
  if (previewSeconds(textId) !== null) stopCanvasPreview();
};

/**
 * Hace entrar un texto una vez, desde el principio: en el lienzo o, si se está
 * escribiendo, en su editor. Sin animación, o con las animaciones en pausa (un
 * panel abierto), se queda como está; y si se estaba viendo entrar, termina.
 */
export const playTextEntrance = (textId: string) => {
  const isBeingWritten = editorStore.getState().editingTextId === textId;
  if (!canEnter(textId) || (isPageClockPaused() && !isBeingWritten)) {
    stopTextEntrance(textId);
    return;
  }
  if (isBeingWritten) {
    playEditorEntrance();
    return;
  }
  // Al terminar no sigue por donde vaya el audio o el video.
  isSkipped = playingSeconds(editorStore.getState()) !== null;
  playTextPreview(textId);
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

/** El segundo de su entrada que se pinta de un texto; `Infinity`: entero. */
export const paintedEntranceSeconds = (textId: string) => {
  if (areTextsComplete) return Infinity;
  markPreviewPainted();
  return enteringSeconds.get(textId) ?? Infinity;
};
