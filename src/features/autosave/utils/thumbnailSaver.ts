import { drawDocumentSnapshot } from "../../../editor/stage/documentSnapshot";
import { isTextEntrancePlaying } from "../../../editor/stage/textEntranceClock";
import type { EditorStore } from "../../../editor/store/editorStore";
import { selectHasDocumentContent } from "../../../editor/store/selectors";
import { whilePressed } from "../../../lib/whilePressed";
import { pendingDrawingStore } from "../stores/pendingDrawingStore";
import { writeThumbnail } from "./drawingStorage";

/** La miniatura de «Seguir editando» (44 × 56 px), para pantallas de 3x. */
const THUMBNAIL_SIZE = { width: 132, height: 168 };

/**
 * Como mucho, una miniatura cada tanto y nunca mientras se aprieta la pantalla
 * o entra un texto con su animación: dibujarla para la app unos 50 ms en un
 * móvil lento (CPU ×6), y a mitad de un trazo se notaría.
 */
export const THUMBNAIL_INTERVAL_MS = 5000;
const BUSY_RETRY_MS = 500;

/** En WebP; Safari, que no lo escribe, la hace en PNG. */
const createThumbnail = () =>
  drawDocumentSnapshot(THUMBNAIL_SIZE)?.toDataURL("image/webp", 0.8) ?? null;

/** Guarda la miniatura del dibujo, que se ve en el inicio. */
export const createThumbnailSaver = (getState: () => EditorStore) => {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let takenAt = 0;
  /** El dibujo cambió después de la última miniatura. */
  let isOutdated = false;
  let isPressed = false;

  const stop = () => {
    clearTimeout(timer);
    timer = undefined;
  };

  /**
   * Hace la miniatura ahora, si hace falta, y la guarda. El lienzo tiene que
   * verse: oculto, en el inicio, no mide nada.
   */
  const save = () => {
    stop();
    const state = getState();
    const { documentId } = state;
    if (!isOutdated || !documentId || !selectHasDocumentContent(state)) return;
    const thumbnail = createThumbnail();
    if (!thumbnail) return;
    isOutdated = false;
    takenAt = Date.now();
    pendingDrawingStore.setState({ thumbnail });
    // Sin miniatura, el dibujo se abre igual.
    writeThumbnail(documentId, thumbnail).catch((error: unknown) =>
      console.warn("No se pudo guardar la miniatura", error)
    );
  };

  const saveIfEditing = () => {
    stop();
    if (getState().mode !== "home") save();
  };

  const saveWhenIdle = () => {
    if (isPressed || isTextEntrancePlaying()) {
      timer = setTimeout(saveWhenIdle, BUSY_RETRY_MS);
    } else {
      saveIfEditing();
    }
  };

  /** Está atento a si se aprieta la pantalla. Devuelve cómo parar. */
  const start = () => {
    const stopWatchingPresses = whilePressed(document.body, () => {
      isPressed = true;
      return () => {
        isPressed = false;
      };
    });
    return () => {
      stopWatchingPresses();
      stop();
    };
  };

  return {
    start,
    /** Al ir al inicio, justo antes de que se oculte el lienzo. */
    save,
    saveIfEditing,
    markOutdated: () => {
      isOutdated = true;
    },
    /** La hace cuando toque: enseguida si la última es de hace rato. */
    schedule: () => {
      timer ??= setTimeout(
        saveWhenIdle,
        Math.max(0, takenAt + THUMBNAIL_INTERVAL_MS - Date.now())
      );
    },
    /** Se empezó otro documento: la última es de otro. */
    reset: () => {
      stop();
      takenAt = 0;
      pendingDrawingStore.setState({ thumbnail: null });
    },
  };
};
