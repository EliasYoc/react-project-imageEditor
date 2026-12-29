import { hasSourceFile, type LogEntry } from "../../../editor/model/types";
import type { EditorState } from "../../../editor/store/editorStore";
import { releaseUnusedUrls } from "./objectUrlFor";

/** El documento y todas las versiones de su historial. */
type DocumentHistory = Pick<EditorState, "log" | "past" | "future">;

interface DocumentHistoryStore {
  getState: () => DocumentHistory;
  subscribe: (
    listener: (state: DocumentHistory, previous: DocumentHistory) => void
  ) => () => void;
}

/**
 * Los `src` de las imágenes y las fotos con marco de cada log. Un log no cambia nunca y el
 * historial comparte los suyos: cada uno se recorre una sola vez.
 */
const sourcesByLog = new WeakMap<LogEntry[], string[]>();

const imageSourcesIn = (log: LogEntry[]) => {
  let sources = sourcesByLog.get(log);
  if (!sources) {
    sources = log.flatMap((entry) => (hasSourceFile(entry) ? [entry.src] : []));
    sourcesByLog.set(log, sources);
  }
  return sources;
};

/** Los `src` que usan el documento y todo su historial. */
export const usedImageSources = ({ log, past, future }: DocumentHistory) => {
  const used = new Set<string>();
  for (const version of [{ log }, ...past, ...future]) {
    for (const src of imageSourcesIn(version.log)) used.add(src);
  }
  return used;
};

/**
 * Suelta los archivos insertados (imágenes, GIFs, stickers y fotos con
 * marco) en cuanto ya no
 * los usa el documento ni su historial: al empezar otro documento, al
 * borrarlo todo definitivamente, al hacer un cambio después de deshacer su
 * inserción o cuando su paso sale del historial (`MAX_HISTORY`).
 *
 * Solo se mira cuando cambia el historial (`past` o `future`): lo que no pasa
 * por él (arrastrar un slider, seleccionar) no quita ningún elemento. Se
 * suelta en la tarea siguiente, cuando React ya quitó los elementos del
 * lienzo. Devuelve cómo dejar de vigilar.
 */
export const watchUnusedFiles = (store: DocumentHistoryStore) => {
  let pending: ReturnType<typeof setTimeout> | undefined;
  const releaseUnused = () => {
    pending = undefined;
    releaseUnusedUrls(usedImageSources(store.getState()));
  };
  const unsubscribe = store.subscribe((state, previous) => {
    if (state.past === previous.past && state.future === previous.future) {
      return;
    }
    pending ??= setTimeout(releaseUnused, 0);
  });
  return () => {
    unsubscribe();
    clearTimeout(pending);
  };
};
