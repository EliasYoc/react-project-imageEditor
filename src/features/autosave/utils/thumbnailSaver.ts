import { drawDocumentSnapshot } from "../../../editor/stage/documentSnapshot";
import type { EditorStore } from "../../../editor/store/editorStore";
import { selectHasDocumentContent } from "../../../editor/store/selectors";
import { whilePressed } from "../../../lib/whilePressed";
import { pendingDrawingStore } from "../stores/pendingDrawingStore";
import { writeThumbnail } from "./drawingStorage";

/** La miniatura de «Seguir editando» (44 × 56 px), para pantallas de 3x. */
const THUMBNAIL_SIZE = { width: 132, height: 168 };

/**
 * Como mucho, una miniatura cada tanto y nunca mientras se aprieta la
 * pantalla: dibujarla para la app unos 50 ms en un móvil lento (CPU ×6), y a
 * mitad de un trazo se notaría.
 */
export const THUMBNAIL_INTERVAL_MS = 5000;
const PRESSED_RETRY_MS = 500;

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

  /** Hace la miniatura ahora, si hace falta, y la guarda. */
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

  const saveOnceReleased = () => {
    if (isPressed) timer = setTimeout(saveOnceReleased, PRESSED_RETRY_MS);
    else save();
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
    save,
    markOutdated: () => {
      isOutdated = true;
    },
    /** La hace cuando toque: enseguida si la última es de hace rato. */
    schedule: () => {
      timer ??= setTimeout(
        saveOnceReleased,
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
