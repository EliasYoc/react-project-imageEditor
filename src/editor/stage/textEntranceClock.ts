import { useStore } from "zustand";
import { createStore } from "zustand/vanilla";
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

/**
 * Hace entrar un texto una vez, desde el principio. Con las animaciones en
 * pausa (un panel abierto) no: se quedaría a medias.
 */
export const playTextEntrance = (textId: string) => {
  if (isPageClockPaused()) return;
  previewStore.setState({ textId, startedAt: null });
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

/**
 * El segundo que se pinta. El tiempo empieza a contar al pedirlo por primera
 * vez: preparar un texto largo tarda, y se comería el principio.
 */
export const paintedTextEntranceSeconds = () => {
  const seconds = textEntranceSeconds();
  if (seconds !== null) return seconds;
  previewStore.setState({ startedAt: currentAnimationTime(null) });
  return 0;
};
