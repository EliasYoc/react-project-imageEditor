/*
 * La carpeta de trabajo de la app en el disco: una carpeta propia dentro del
 * Origin Private File System (OPFS), el espacio de archivos que el navegador
 * da a cada web. El usuario no la ve, no hace falta pedirle permiso y ninguna
 * otra web puede leerla. Ahí se escribe, por ejemplo, el video que se está
 * exportando, para no tenerlo entero en memoria (ver `scratchFiles.ts`).
 *
 * Este archivo va en la pantalla de inicio (de él depende la duración máxima
 * de un video): solo lleva lo justo para saber si se puede usar.
 */

const DIRECTORY_NAME = "archivos-de-trabajo";

export const getScratchDirectory = async () => {
  const root = await navigator.storage.getDirectory();
  return root.getDirectoryHandle(DIRECTORY_NAME, { create: true });
};

/** Lo que hace falta: OPFS, escribir en sus archivos y Web Locks. */
const hasScratchApis = () =>
  typeof navigator.storage?.getDirectory === "function" &&
  typeof FileSystemFileHandle === "function" &&
  typeof FileSystemFileHandle.prototype.createWritable === "function" &&
  typeof navigator.locks?.request === "function";

const checkScratchSupport = async () => {
  if (!hasScratchApis()) return false;
  try {
    // En navegación privada, algunos navegadores tienen la función pero
    // niegan la carpeta.
    await getScratchDirectory();
    return true;
  } catch {
    return false;
  }
};

let scratchSupport: Promise<boolean> | null = null;

/**
 * Si el navegador deja escribir archivos de trabajo en el disco. Se comprueba
 * una vez: la respuesta no cambia mientras la página está abierta.
 */
export const canUseScratchFiles = () =>
  (scratchSupport ??= checkScratchSupport());

/**
 * Borra los archivos de trabajo que dejaron visitas anteriores, como el
 * último video exportado: no deben ocupar el disco para siempre. El código
 * que los borra solo se descarga si el navegador tiene la carpeta.
 */
export const removeLeftoverScratchFiles = async () => {
  if (!(await canUseScratchFiles())) return;
  const { removeUnusedScratchFiles } = await import("./scratchFiles");
  await removeUnusedScratchFiles();
};
