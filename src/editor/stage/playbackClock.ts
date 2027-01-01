import { useStore } from "zustand";
import { createStore } from "zustand/vanilla";
import { lastNotificationEnd } from "../elements/notification/notificationTimeline";
import { lastEntranceEnd } from "../elements/textAnimation/entranceEnd";
import type { VideoSource } from "../model/types";
import { editorStore, type EditorStore } from "../store/editorStore";
import {
  selectElements,
  selectNotifications,
  selectVideo,
} from "../store/selectors";
import { currentAnimationTime, onAnimationTick } from "./animationClock";
import { audioPlaybackSeconds } from "./audioPlaybackClock";

/*
 * Qué se reproduce en el lienzo, y por qué segundo va: el video, el audio o,
 * sin ninguno de los dos, una vista previa.
 */

/** Algo que se ve una vez en el lienzo, desde el principio. */
interface CanvasPreview {
  isPlaying: boolean;
  /**
   * El único texto que se ve entrar, al elegir su animación; null: todo como
   * saldrá en el video, con el ▶ de la barra.
   */
  textId: string | null;
  /** Cuándo empezó, en el reloj de la página (null: aún no se ha pintado). */
  startedAt: number | null;
}

const NO_PREVIEW: CanvasPreview = {
  isPlaying: false,
  textId: null,
  startedAt: null,
};

const previewStore = createStore<CanvasPreview>()(() => NO_PREVIEW);
let stopPreviewTicks: (() => void) | null = null;
/** Sus textos ya se pintaron alguna vez (`markPreviewPainted`). */
let isPreviewPainted = false;

/** Hasta cuándo dura una vista previa, y hasta cuándo entran sus textos. */
const previewEnds = (textId: string | null) => {
  const state = editorStore.getState();
  const elements = selectElements(state);
  if (textId !== null) {
    const text = elements.filter(({ id }) => id === textId);
    const entranceEnd = lastEntranceEnd(text, state.canvasSize);
    return { entranceEnd, end: entranceEnd };
  }
  const entranceEnd = lastEntranceEnd(elements, state.canvasSize);
  const notificationEnd = lastNotificationEnd(selectNotifications(state));
  return { entranceEnd, end: Math.max(entranceEnd, notificationEnd) };
};

export const stopCanvasPreview = () => {
  stopPreviewTicks?.();
  stopPreviewTicks = null;
  previewStore.setState(NO_PREVIEW);
};

/**
 * Empieza una vista previa, que se para sola al terminar. Si hay textos que
 * entran, el tiempo cuenta desde que se pintan por primera vez: preparar los
 * largos tarda, y se comería el principio.
 */
const playPreview = (textId: string | null) => {
  stopCanvasPreview();
  isPreviewPainted = false;
  previewStore.setState({ isPlaying: true, textId });
  stopPreviewTicks = onAnimationTick(null, (now) => {
    const { startedAt } = previewStore.getState();
    const { entranceEnd, end } = previewEnds(textId);
    if (startedAt === null) {
      if (isPreviewPainted || entranceEnd === 0) {
        previewStore.setState({ startedAt: now });
      }
    } else if (now - startedAt >= end) {
      stopCanvasPreview();
    }
  });
};

/**
 * El ▶ de la barra, en una foto o un lienzo sin audio: los textos con animación
 * y las notificaciones, como saldrán en el video.
 */
export const playDocumentPreview = () => playPreview(null);

/** Un solo texto entra con su animación. */
export const playTextPreview = (textId: string) => playPreview(textId);

/** Lo llama un texto que entra cada vez que se pinta. */
export const markPreviewPainted = () => {
  isPreviewPainted = true;
};

export const useIsDocumentPreviewPlaying = () =>
  useStore(previewStore, ({ isPlaying, textId }) => isPlaying && !textId);

/** Si el texto entra en la vista previa que se está viendo. */
export const useIsTextInPreview = (id: string) =>
  useStore(
    previewStore,
    ({ isPlaying, textId }) => isPlaying && (!textId || textId === id)
  );

/**
 * Por dónde va la vista previa de un texto o, sin él, la de todo el documento.
 * null: no se está viendo.
 */
export const previewSeconds = (textId: string | null) => {
  const { isPlaying, textId: shownId, startedAt } = previewStore.getState();
  if (!isPlaying || textId !== shownId) return null;
  return startedAt === null ? 0 : currentAnimationTime(null) - startedAt;
};

/**
 * El segundo del documento que suena o se reproduce: el del video, el del
 * audio o el del ▶ de la barra. null si no se reproduce nada.
 */
export const playingSeconds = (state: EditorStore) => {
  const video = selectVideo(state);
  if (video) return video.element.paused ? null : currentAnimationTime(video);
  const audio = state.audio ? audioPlaybackSeconds() : null;
  return audio ?? previewSeconds(null);
};

/** Con los que un video avisa de que empieza o deja de reproducirse. */
const PLAYBACK_EVENTS = ["play", "pause"] as const;

/**
 * Llama a `onTick` cada vez que puede cambiar `playingSeconds` (sin video, en
 * cada frame de la pantalla). Devuelve cómo parar.
 */
export const onPlaybackTick = (
  video: VideoSource | null,
  onTick: () => void
) => {
  const stopTicks = onAnimationTick(video, onTick);
  for (const type of PLAYBACK_EVENTS) {
    video?.element.addEventListener(type, onTick);
  }
  return () => {
    stopTicks();
    for (const type of PLAYBACK_EVENTS) {
      video?.element.removeEventListener(type, onTick);
    }
  };
};
