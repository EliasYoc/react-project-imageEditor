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

/**
 * Crea un archivo de trabajo vacío, con un nombre que no se repite, listo
 * para escribirlo. Solo se puede usar si `canUseScratchFiles()` lo permite.
 */
export const createScratchFile = async (
  extension: string
): Promise<ScratchFile> => {
  const directory = await getScratchDirectory();
  const name = `${crypto.randomUUID()}.${extension}`;
  const handle = await directory.getFileHandle(name, { create: true });
  const writable = await handle.createWritable();
  return {
    writable,
    read: () => handle.getFile(),
    remove: async () => {
      // Si nadie llegó a escribirlo, sigue abierto: se cierra sin guardar.
      if (!writable.locked) await writable.abort().catch(() => {});
      await directory.removeEntry(name);
    },
  };
};
