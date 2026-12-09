import { canUseScratchFiles } from "../../../lib/scratchDirectory";
import { createScratchFile, type ScratchFile } from "../../../lib/scratchFiles";
import type { EncodeVideoResult } from "./encodeVideo";

/*
 * El video que se exporta se escribe en un archivo del disco (ver
 * `scratchDirectory.ts`), no en memoria: así un video largo no deja al
 * teléfono sin memoria. Si el navegador no deja, se arma en memoria como
 * antes, y por eso allí la duración máxima es más corta.
 */

/**
 * El archivo de la última exportación de esta pestaña. No se borra al
 * entregar el video, porque la descarga, o la app con la que se compartió,
 * aún pueden estar leyéndolo: se borra al empezar la siguiente.
 */
let lastExportFile: ScratchFile | null = null;

/** Borra del disco el archivo de la última exportación, si lo hay. */
const removeLastExportFile = async () => {
  const file = lastExportFile;
  lastExportFile = null;
  // Si no se pudiera borrar, no es motivo para que falle la exportación.
  await file?.remove().catch((error: unknown) => console.error(error));
};

/** Un archivo nuevo para la exportación, o null si va en memoria. */
const createExportFile = async () => {
  await removeLastExportFile();
  if (!(await canUseScratchFiles())) return null;
  lastExportFile = await createScratchFile("mp4");
  return lastExportFile;
};

/**
 * Da a `encode` dónde escribir el video: un archivo del disco, o null para
 * armarlo en memoria. Si al final no hay un video que entregar (se canceló o
 * falló), el archivo se borra enseguida.
 */
export const withExportFile = async (
  encode: (file: ScratchFile | null) => Promise<EncodeVideoResult>
) => {
  const file = await createExportFile();
  try {
    const result = await encode(file);
    if (result.status !== "done") await removeLastExportFile();
    return result;
  } catch (error) {
    await removeLastExportFile();
    throw error;
  }
};
