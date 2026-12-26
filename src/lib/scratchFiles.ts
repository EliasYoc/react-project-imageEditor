import { getScratchDirectory } from "./scratchDirectory";

/** Un archivo de trabajo en el disco (ver `scratchDirectory.ts`). */
export interface ScratchFile {
  /**
   * Para escribirlo. Acepta trozos `{ type: "write", position, data }` en
   * cualquier orden, que es lo que da `StreamTarget` de mediabunny.
   */
  writable: FileSystemWritableFileStream;
  /**
   * Lo escrito, una vez cerrado `writable`: un `File` que se lee del disco
   * cuando hace falta, sin cargarlo en memoria.
   */
  read: () => Promise<File>;
  /** Lo borra del disco (si aún se estaba escribiendo, sin guardar nada). */
  remove: () => Promise<void>;
}

/*
 * Mientras una pestaña usa un archivo de trabajo, tiene su candado (Web
 * Locks, compartido por todas las pestañas de la app): así otra pestaña que
 * limpia la carpeta no se lo borra. El navegador suelta los candados de una
 * pestaña al cerrarla, y entonces sus archivos ya se pueden borrar.
 *
 * El candado va por el nombre sin extensión: mientras se escribe, el
 * navegador puede guardar al lado una copia temporal con otra extensión
 * (`.crswap` en Chrome), que también es de ese archivo.
 */
const lockName = (fileName: string) =>
  `archivo-de-trabajo:${fileName.split(".")[0]}`;

/** Toma el candado y devuelve cómo soltarlo. */
const holdLock = (name: string) =>
  new Promise<() => void>((resolve) => {
    void navigator.locks.request(
      name,
      () => new Promise<void>((release) => resolve(release))
    );
  });

/**
 * Crea un archivo de trabajo vacío, con un nombre que no se repite, listo
 * para escribirlo. Solo se puede usar si `canUseScratchFiles()` lo permite.
 */
export const createScratchFile = async (
  extension: string
): Promise<ScratchFile> => {
  const directory = await getScratchDirectory();
  const name = `${crypto.randomUUID()}.${extension}`;
  // Antes de crearlo: así nadie lo ve sin su candado.
  const releaseLock = await holdLock(lockName(name));
  try {
    const handle = await directory.getFileHandle(name, { create: true });
    const writable = await handle.createWritable();
    return {
      writable,
      read: () => handle.getFile(),
      remove: async () => {
        try {
          // Si nadie llegó a escribirlo, sigue abierto: se cierra sin guardar.
          if (!writable.locked) await writable.abort().catch(() => {});
          await directory.removeEntry(name);
        } finally {
          releaseLock();
        }
      },
    };
  } catch (error) {
    releaseLock();
    throw error;
  }
};

/**
 * Borra los archivos de trabajo que no usa ninguna pestaña: los de una
 * pestaña ya cerrada, o los que quedaron si el navegador se cerró a medias.
 */
export const removeUnusedScratchFiles = async () => {
  const directory = await getScratchDirectory();
  // Primero los nombres: borrar mientras se recorre la carpeta no es seguro.
  const names: string[] = [];
  for await (const name of directory.keys()) names.push(name);
  for (const name of names) {
    await navigator.locks.request(
      lockName(name),
      { ifAvailable: true },
      async (lock) => {
        // Sin candado (null), otra pestaña lo está usando.
        if (!lock) return;
        // Si el navegador aún lo tiene abierto, se intentará la próxima vez.
        await directory.removeEntry(name).catch(() => {});
      }
    );
  }
};

/**
 * Si caben `bytes` más en el espacio que el navegador da a esta web (una
 * parte del disco libre). Si no lo dice, se supone que sí: `storage` solo
 * existe con HTTPS o en localhost.
 */
export const hasFreeSpace = async (bytes: number) => {
  if (typeof navigator.storage?.estimate !== "function") return true;
  const { quota, usage } = await navigator.storage.estimate();
  if (quota === undefined || usage === undefined) return true;
  return quota - usage >= bytes;
};
