import type { StoreApi } from "zustand/vanilla";
import { toast } from "../../../components/ui/Toast";
import type { VideoSource } from "../../../editor/model/types";
import {
  getTextDraft,
  onTextDraftChange,
} from "../../../editor/stage/textEditor/textDraftStore";
import {
  editorStore,
  type EditorStore,
} from "../../../editor/store/editorStore";
import { selectHasDocumentContent } from "../../../editor/store/selectors";
import { saveStatusStore } from "../stores/saveStatusStore";
import { createDrawingRecorder, type DrawingRecorder } from "./drawingRecorder";
import {
  deleteDrawing,
  deleteRecords,
  NoSpaceError,
  writeDrawing,
  writeFile,
} from "./drawingStorage";
import { rememberTabDrawing } from "./rememberedDrawing";
import { DRAWING_VERSION } from "./savedDrawing";
import { heldDrawingId, holdDrawing, releaseDrawing } from "./tabDrawing";
import { createThumbnailSaver } from "./thumbnailSaver";

/** Cuánto se espera sin más cambios antes de guardar. */
export const SAVE_DELAY_MS = 500;
/** Si los cambios no paran (arrastrar un slider), se guarda cada tanto. */
export const MAX_SAVE_DELAY_MS = 3000;

const CANNOT_SAVE_MESSAGE =
  "Este navegador no puede guardar el dibujo: si recargas la página, se perderá";

const NO_SPACE_FOR_VIDEO_MESSAGE =
  "No hay espacio para guardar este video: si recargas la página, se perderá";

const NO_SPACE_MESSAGE =
  "No hay espacio para guardar el dibujo: si recargas la página, se perderá";
/** Más que un aviso normal: dicen que se puede perder el trabajo. */
const WARNING_DURATION_MS = 10_000;

/** Lo que se guarda del editor: si cambia algo de esto, hay que guardar. */
const SAVED_KEYS = [
  "documentId",
  "canvasSize",
  "photo",
  "log",
  "past",
  "future",
  "backdrop",
  "audio",
  "videoClip",
  "videoPast",
  "videoFuture",
  "brush",
  "mode",
  "selectedElementId",
  "shownNotificationId",
] as const satisfies readonly (keyof EditorStore)[];

/**
 * Guarda el dibujo mientras se edita, para que recargar la página no lo
 * pierda. La app usa uno solo (`drawingSaver`).
 */
export const createDrawingSaver = (
  store: Pick<StoreApi<EditorStore>, "getState" | "subscribe">
) => {
  /** Lo que ya está escrito del documento abierto. */
  let recorded: { id: string; recorder: DrawingRecorder } | null = null;
  /** Lo que hay en el editor ya está guardado. */
  let isSaved = true;
  let saving: Promise<void> | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  /** Cuándo empezaron los cambios que aún no se han guardado. */
  let changedAt: number | null = null;
  let failuresInARow = 0;
  let hasWarned = false;
  /**
   * Un documento con un video que no cabe: no se intenta en cada cambio, solo
   * al volver a la app.
   */
  let tooBigId: string | null = null;
  const thumbnail = createThumbnailSaver(store.getState);

  /** Borra el dibujo guardado de esta pestaña. */
  const discardHeldDrawing = async () => {
    recorded = null;
    const id = heldDrawingId();
    if (id === null) return;
    await deleteDrawing(id);
    releaseDrawing();
  };

  const writeDocument = async (state: EditorStore) => {
    const { documentId } = state;
    if (documentId === null) return;
    // Se empezó otro documento (o se vació este): el guardado ya se descartó.
    if (heldDrawingId() !== documentId || !selectHasDocumentContent(state)) {
      await discardHeldDrawing();
    }
    if (!selectHasDocumentContent(state)) return;
    await holdDrawing(documentId);

    if (recorded?.id !== documentId) {
      recorded = { id: documentId, recorder: createDrawingRecorder() };
    }
    const { recorder } = recorded;
    const changes = recorder.record(state, getTextDraft());
    for (const [number, file] of changes.newFiles) {
      await writeFile(documentId, number, file);
      recorder.markFileSaved(number);
    }
    await writeDrawing(documentId, {
      info: { version: DRAWING_VERSION, savedAt: Date.now() },
      drawing: changes.drawing,
      entries: changes.newEntries,
    });
    recorder.markDrawingSaved(changes);
    rememberTabDrawing(documentId);
    thumbnail.schedule();
    await deleteRecords(documentId, {
      entries: changes.unusedEntries,
      files: changes.unusedFiles,
    });
    recorder.markUnusedDeleted(changes);
  };

  /**
   * Un fallo suelto se reintenta sin decir nada: Safari, por ejemplo, a veces
   * cierra la base de datos al volver a la app. Si se repite, se avisa una
   * vez y se vuelve a intentar con el siguiente cambio.
   */
  const handleFailure = (error: unknown, failed: EditorStore) => {
    console.error(error);
    isSaved = false;
    const isOutOfSpace = error instanceof NoSpaceError;
    if (isOutOfSpace && error.file && error.file === failed.photo.video?.file) {
      saveStatusStore.setState({ isOutOfSpace });
      // En los reintentos ya se sabe: lo recuerda el botón ⋮.
      if (tooBigId === failed.documentId) return;
      tooBigId = failed.documentId;
      toast.error(NO_SPACE_FOR_VIDEO_MESSAGE, {
        durationMs: WARNING_DURATION_MS,
      });
      return;
    }
    failuresInARow++;
    if (failuresInARow < 2) return;
    saveStatusStore.setState({ isOutOfSpace });
    if (hasWarned) return;
    hasWarned = true;
    toast.error(isOutOfSpace ? NO_SPACE_MESSAGE : CANNOT_SAVE_MESSAGE, {
      durationMs: WARNING_DURATION_MS,
    });
  };

  const isTooBig = () =>
    tooBigId !== null && store.getState().documentId === tooBigId;

  /** Guarda lo que hay ahora. Nunca hay dos guardados a la vez. */
  const saveOnce = async () => {
    clearTimeout(timer);
    saving ??= (async () => {
      const state = store.getState();
      changedAt = null;
      isSaved = true;
      try {
        await writeDocument(state);
        failuresInARow = 0;
        tooBigId = null;
        saveStatusStore.setState({ isOutOfSpace: false });
      } catch (error) {
        handleFailure(error, state);
      } finally {
        saving = null;
      }
      // Hubo cambios mientras se guardaba, o el primer fallo.
      if (!isSaved && failuresInARow < 2) schedule();
    })();
    await saving;
  };

  const schedule = () => {
    // Al terminar el guardado en marcha se mira si queda algo.
    if (saving || isTooBig()) return;
    const now = Date.now();
    changedAt ??= now;
    clearTimeout(timer);
    timer = setTimeout(
      () => void saveOnce(),
      Math.min(SAVE_DELAY_MS, changedAt + MAX_SAVE_DELAY_MS - now)
    );
  };

  const onChange = () => {
    isSaved = false;
    thumbnail.markOutdated();
    schedule();
  };

  /**
   * Guarda ya lo que falte, sin esperar. Es true si todo queda guardado (sin
   * documento abierto no hay nada que guardar).
   */
  const saveNow = async () => {
    await saving;
    // Dos vueltas: la segunda, por si algo cambió durante la primera.
    for (let attempt = 0; attempt < 2 && !isSaved; attempt++) {
      if (isTooBig()) break;
      await saveOnce();
    }
    return isSaved;
  };

  /**
   * Al volver a la app se prueba otra vez lo que no se pudo guardar: puede
   * que el usuario haya salido a liberar espacio.
   */
  const retryAfterFailure = () => {
    if (failuresInARow > 0 || isTooBig()) void saveOnce();
  };

  /** En qué momento está el video no lo dice el store: se escucha aparte. */
  let stopWatchingVideo = () => {};
  const watchVideo = (video: VideoSource | null) => {
    stopWatchingVideo();
    const listening = new AbortController();
    stopWatchingVideo = () => listening.abort();
    for (const type of ["pause", "seeked"]) {
      video?.element.addEventListener(type, onChange, {
        signal: listening.signal,
      });
    }
  };

  /** Empieza a guardar los cambios. Devuelve cómo parar. */
  const watch = () => {
    if (store.getState().documentId !== null) onChange();
    watchVideo(store.getState().photo.video);
    const stopWatchingStore = store.subscribe((state, previous) => {
      if (SAVED_KEYS.some((key) => state[key] !== previous[key])) onChange();
      if (state.documentId !== previous.documentId) thumbnail.reset();
      if (state.photo.video !== previous.photo.video) {
        watchVideo(state.photo.video);
      }
      // Antes de que se oculte el lienzo: el inicio la muestra enseguida.
      if (state.mode === "home" && previous.mode !== "home") thumbnail.save();
    });
    const stopWatchingText = onTextDraftChange(onChange);
    const stopThumbnails = thumbnail.start();
    // El último momento fiable en el móvil: si el navegador cierra después la
    // pestaña, ya no avisa.
    const onVisibilityChange = () => {
      if (document.visibilityState !== "hidden") {
        retryAfterFailure();
        return;
      }
      // Si se está reproduciendo, ya va por otro momento.
      if (store.getState().photo.video) isSaved = false;
      // El dibujo primero, por si el navegador no da tiempo a las dos cosas.
      void saveNow().then(thumbnail.saveIfEditing);
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    // En el ordenador se puede ir a otra ventana sin que esta se oculte.
    window.addEventListener("focus", retryAfterFailure);
    return () => {
      clearTimeout(timer);
      stopThumbnails();
      stopWatchingStore();
      stopWatchingText();
      stopWatchingVideo();
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("focus", retryAfterFailure);
    };
  };

  return {
    watch,
    saveNow,
    /** El documento `id` se abrió de un dibujo guardado, que sigue siendo el suyo. */
    adopt: (id: string, recorder: DrawingRecorder) => {
      recorded = { id, recorder };
    },
  };
};

export const drawingSaver = createDrawingSaver(editorStore);
