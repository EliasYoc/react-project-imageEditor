import {
  createStore,
  del,
  delMany,
  get,
  getMany,
  keys,
  set,
  setMany,
  type UseStore,
} from "idb-keyval";
import { hasFreeSpace } from "../../../lib/scratchFiles";
import type { SavedDrawing, SavedEntry } from "./savedDrawing";

/*
 * Los dibujos guardados, en IndexedDB (la base de datos del navegador). Cada
 * dibujo son varios registros, con claves `[id del dibujo, tipo, número]`:
 *
 * - "info": lo justo para saber que está y de cuándo es, sin leer el resto;
 * - "drawing": qué entradas y archivos lo forman, y lo demás del documento;
 * - "entry": cada trazo y cada versión de un elemento. No cambian nunca: solo
 *   se escriben los nuevos y se borran los que ya no se usan;
 * - "file": la foto, el video, las imágenes, los GIFs, los stickers y el audio;
 * - "thumbnail": su miniatura, como URL `data:` (pesa unos pocos kB).
 */
type RecordKey =
  | [drawingId: string, kind: "info" | "drawing" | "thumbnail"]
  | [drawingId: string, kind: "entry" | "file", number: number];

/** Lo que se sabe de un dibujo guardado sin abrirlo. */
export interface DrawingInfo {
  /** El formato con que se guardó (`DRAWING_VERSION`). */
  version: number;
  /** Cuándo, en ms desde 1970. */
  savedAt: number;
}

export interface ListedDrawing extends DrawingInfo {
  id: string;
}

let database: UseStore | null = null;
/** Solo se abre al usarla por primera vez. */
const drawings = () => (database ??= createStore("lienzi", "dibujos"));

/**
 * Los ids de todo lo que hay guardado, también de los dibujos que se dejaron
 * de guardar o de borrar a medias, que no salen en `listDrawings`.
 */
export const listStoredIds = async () => [
  ...new Set((await keys<RecordKey>(drawings())).map(([id]) => id)),
];

/** Los dibujos guardados, del más reciente al más antiguo. */
export const listDrawings = async (): Promise<ListedDrawing[]> => {
  const infoKeys = (await keys<RecordKey>(drawings())).filter(
    ([, kind]) => kind === "info"
  );
  const infos = await getMany<DrawingInfo>(infoKeys, drawings());
  return infoKeys
    .flatMap(([id], index) => {
      const info = infos[index];
      return info ? [{ id, ...info }] : [];
    })
    .sort((a, b) => b.savedAt - a.savedAt);
};

export const readDrawing = async (id: string) => {
  const [info, drawing] = await getMany<unknown>(
    [
      [id, "info"],
      [id, "drawing"],
    ],
    drawings()
  );
  if (!info || !drawing) return null;
  return { info: info as DrawingInfo, drawing: drawing as SavedDrawing };
};

/** Los registros `numbers`, por su número (los que falten no salen). */
const readNumbered = async <T>(
  id: string,
  kind: "entry" | "file",
  numbers: readonly number[]
) => {
  const values = await getMany<T>(
    numbers.map((number) => [id, kind, number]),
    drawings()
  );
  const found = new Map<number, T>();
  numbers.forEach((number, index) => {
    const value = values[index];
    if (value !== undefined) found.set(number, value);
  });
  return found;
};

export const readEntries = (id: string, numbers: readonly number[]) =>
  readNumbered<SavedEntry>(id, "entry", numbers);

export const readFiles = (id: string, numbers: readonly number[]) =>
  readNumbered<File>(id, "file", numbers);

/** Lo que se quería guardar no cabe en el espacio que el navegador da a la app. */
export class NoSpaceError extends Error {
  constructor(
    /** El archivo que no cabe (null: lo demás del dibujo). */
    readonly file: Blob | null,
    options?: ErrorOptions
  ) {
    super("No hay espacio para guardar el dibujo", options);
    this.name = "NoSpaceError";
  }
}

const isQuotaError = (error: unknown) =>
  error instanceof DOMException && error.name === "QuotaExceededError";

/**
 * Los archivos van antes que el dibujo que los usa (`writeDrawing`). Falla
 * con `NoSpaceError` si no cabe; se mira antes para no copiar un video
 * grande en vano.
 */
export const writeFile = async (id: string, number: number, file: Blob) => {
  if (!(await hasFreeSpace(file.size))) throw new NoSpaceError(file);
  try {
    await set([id, "file", number], file, drawings());
  } catch (error) {
    throw isQuotaError(error)
      ? new NoSpaceError(file, { cause: error })
      : error;
  }
};

/**
 * Escribe el dibujo y sus entradas nuevas en una sola transacción: o queda
 * todo o no cambia nada, así que nunca hay un dibujo a medias. Falla con
 * `NoSpaceError` si no cabe.
 */
export const writeDrawing = async (
  id: string,
  {
    info,
    drawing,
    entries,
  }: {
    info: DrawingInfo;
    drawing: SavedDrawing;
    entries: ReadonlyMap<number, SavedEntry>;
  }
) => {
  try {
    await setMany(
      [
        ...[...entries].map(([number, entry]): [RecordKey, unknown] => [
          [id, "entry", number],
          entry,
        ]),
        [[id, "drawing"], drawing],
        [[id, "info"], info],
      ],
      drawings()
    );
  } catch (error) {
    throw isQuotaError(error)
      ? new NoSpaceError(null, { cause: error })
      : error;
  }
};

/** Borra lo que el dibujo ya no usa. */
export const deleteRecords = async (
  id: string,
  { entries, files }: { entries: readonly number[]; files: readonly number[] }
) => {
  if (entries.length + files.length === 0) return;
  await delMany(
    [
      ...entries.map((number) => [id, "entry", number]),
      ...files.map((number) => [id, "file", number]),
    ],
    drawings()
  );
};

/** Borra un dibujo entero. */
export const deleteDrawing = async (id: string) => {
  // Primero lo que lo da a conocer: si algo falla después, no se ofrece un
  // dibujo al que le faltan partes.
  await del([id, "info"], drawings());
  const all = await keys<RecordKey>(drawings());
  await delMany(
    all.filter(([drawingId]) => drawingId === id),
    drawings()
  );
};

export const readThumbnail = (id: string) =>
  get<string>([id, "thumbnail"], drawings());

export const writeThumbnail = (id: string, thumbnail: string) =>
  set([id, "thumbnail"], thumbnail, drawings());
