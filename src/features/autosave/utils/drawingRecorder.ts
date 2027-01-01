import {
  hasSourceFile,
  isTextElement,
  type AudioClip,
  type LogEntry,
} from "../../../editor/model/types";
import type {
  DocumentSnapshot,
  EditorState,
  VideoSnapshot,
} from "../../../editor/store/editorStore";
import { startingModeFor } from "../../../editor/store/selectors";
import { insertedFile } from "../../images";
import type {
  SavedAudio,
  SavedDrawing,
  SavedEntry,
  SavedSnapshot,
  SavedVideoSnapshot,
} from "./savedDrawing";

/** Lo que se está escribiendo en el editor de texto, aún fuera del documento. */
interface TextDraft {
  id: string;
  text: string;
}

/** El dibujo, y lo que hay que escribir y borrar para guardarlo. */
export interface DrawingChanges {
  drawing: SavedDrawing;
  newEntries: Map<number, SavedEntry>;
  newFiles: Map<number, Blob>;
  unusedEntries: number[];
  unusedFiles: number[];
}

/**
 * Da un número a cada objeto y recuerda cuáles están guardados. `known` son
 * los que ya lo estaban, en un dibujo que se vuelve a abrir.
 */
const createNumbering = <T extends object>(known: ReadonlyMap<number, T>) => {
  const numbers = new WeakMap<T, number>();
  const saved = new Set<number>();
  let last = 0;
  for (const [number, item] of known) {
    numbers.set(item, number);
    saved.add(number);
    last = Math.max(last, number);
  }
  return {
    saved,
    numberOf: (item: T) => {
      let number = numbers.get(item);
      if (number === undefined) {
        number = ++last;
        numbers.set(item, number);
      }
      return number;
    },
    unusedIn: (used: ReadonlyMap<number, T>) =>
      [...saved].filter((number) => !used.has(number)),
  };
};

/**
 * El contenido con lo que se está escribiendo ya puesto en su texto, y sin el
 * texto recién creado en el que aún no se ha escrito nada. En las versiones del
 * historial (`isPastVersion`) solo cambia donde estaba vacío: un texto que ya
 * existía conserva lo que decía.
 */
const withTextDraft = (
  log: LogEntry[],
  draft: TextDraft | null,
  isPastVersion = false
) => {
  let hasChanged = false;
  const next = log.flatMap((entry): LogEntry[] => {
    if (!isTextElement(entry)) return [entry];
    const isDraftOfEntry =
      entry.id === draft?.id && !(isPastVersion && entry.text);
    const text = isDraftOfEntry ? draft.text : entry.text;
    if (text.trim() && text === entry.text) return [entry];
    hasChanged = true;
    return text.trim() ? [{ ...entry, text }] : [];
  });
  return hasChanged ? next : log;
};

/** Una entrada como se guarda: si se pinta con un archivo, con su número. */
const toSavedEntry = (
  entry: LogEntry,
  fileNumber: (file: Blob) => number
): SavedEntry => {
  if (!hasSourceFile(entry)) return entry;
  const { src, ...element } = entry;
  const file = insertedFile(src);
  return { ...element, file: file ? fileNumber(file) : null };
};

/**
 * Convierte el documento en lo que se guarda y recuerda qué está ya guardado.
 *
 * Los trazos y los elementos no cambian nunca (un cambio crea otro objeto) y
 * el historial comparte los suyos con el documento: cada uno se guarda una
 * vez, con su número, y cada paso del historial es solo una lista de números.
 */
export const createDrawingRecorder = (
  known: {
    entries: ReadonlyMap<number, LogEntry>;
    files: ReadonlyMap<number, Blob>;
  } = { entries: new Map(), files: new Map() }
) => {
  const entries = createNumbering(known.entries);
  const files = createNumbering(known.files);

  const record = (
    state: EditorState,
    draft: TextDraft | null
  ): DrawingChanges => {
    const usedEntries = new Map<number, LogEntry>();
    const usedFiles = new Map<number, Blob>();
    const fileNumber = (file: Blob) => {
      const number = files.numberOf(file);
      usedFiles.set(number, file);
      return number;
    };

    // Los pasos del historial repiten muchos logs y audios: cada uno se
    // convierte una sola vez, y al guardarlos siguen siendo el mismo.
    const logs = new Map<LogEntry[], number[]>();
    const saveLog = (log: LogEntry[]) => {
      let saved = logs.get(log);
      if (!saved) {
        saved = log.map((entry) => {
          const number = entries.numberOf(entry);
          usedEntries.set(number, entry);
          return number;
        });
        logs.set(log, saved);
      }
      return saved;
    };
    const audios = new Map<AudioClip, SavedAudio>();
    const saveAudio = (audio: AudioClip) => {
      let saved = audios.get(audio);
      if (!saved) {
        const { file, cover } = audio;
        saved = {
          ...audio,
          file: fileNumber(file),
          cover: cover && fileNumber(cover),
        };
        audios.set(audio, saved);
      }
      return saved;
    };
    const saveSnapshot = ({
      log,
      backdrop,
      audio,
    }: DocumentSnapshot): SavedSnapshot => ({
      log: saveLog(log),
      backdrop,
      ...(audio !== undefined && { audio: audio && saveAudio(audio) }),
    });
    const saveVideoSnapshot = ({
      videoClip,
      audio,
    }: VideoSnapshot): SavedVideoSnapshot => ({
      videoClip,
      audio: audio && saveAudio(audio),
    });

    const saveVersion = (version: DocumentSnapshot) =>
      saveSnapshot({
        ...version,
        log: withTextDraft(version.log, draft, true),
      });

    const { photo } = state;
    const backgroundFile = photo.video?.file ?? photo.file;
    const drawing: SavedDrawing = {
      canvasSize: state.canvasSize,
      background: backgroundFile && {
        kind: photo.video ? "video" : "photo",
        file: fileNumber(backgroundFile),
      },
      videoSeconds: photo.video?.element.currentTime ?? 0,
      current: saveSnapshot({ ...state, log: withTextDraft(state.log, draft) }),
      past: state.past.map(saveVersion),
      future: state.future.map(saveVersion),
      videoEdits: {
        videoClip: state.videoClip,
        videoPast: state.videoPast.map(saveVideoSnapshot),
        videoFuture: state.videoFuture.map(saveVideoSnapshot),
      },
      brush: state.brush,
      // En el inicio, el documento sigue abierto detrás: se vuelve a la misma
      // sección que con «Seguir editando».
      mode: state.mode === "home" ? startingModeFor(photo) : state.mode,
      selectedElementId: state.selectedElementId,
      shownNotificationId: state.shownNotificationId,
    };

    // También los de las ya guardadas: sus archivos siguen haciendo falta.
    const savedEntries = new Map(
      [...usedEntries].map(([number, entry]) => [
        number,
        toSavedEntry(entry, fileNumber),
      ])
    );
    const onlyNew = <T>(used: Map<number, T>, saved: ReadonlySet<number>) =>
      new Map([...used].filter(([number]) => !saved.has(number)));
    return {
      drawing,
      newEntries: onlyNew(savedEntries, entries.saved),
      newFiles: onlyNew(usedFiles, files.saved),
      unusedEntries: entries.unusedIn(usedEntries),
      unusedFiles: files.unusedIn(usedFiles),
    };
  };

  return {
    record,
    /** El archivo ya está escrito: no se vuelve a escribir. */
    markFileSaved: (number: number) => void files.saved.add(number),
    /** El dibujo ya está escrito, con sus entradas nuevas. */
    markDrawingSaved: ({ newEntries }: DrawingChanges) => {
      for (const number of newEntries.keys()) entries.saved.add(number);
    },
    /** Lo que sobraba ya está borrado. */
    markUnusedDeleted: ({ unusedEntries, unusedFiles }: DrawingChanges) => {
      for (const number of unusedEntries) entries.saved.delete(number);
      for (const number of unusedFiles) files.saved.delete(number);
    },
  };
};

export type DrawingRecorder = ReturnType<typeof createDrawingRecorder>;
