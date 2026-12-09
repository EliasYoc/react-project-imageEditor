import { canUseScratchFiles } from "../../../lib/scratchDirectory";
import {
  createScratchFile,
  hasFreeSpace,
  removeUnusedScratchFiles,
  type ScratchFile,
} from "../../../lib/scratchFiles";
import type { EncodeVideoResult } from "./encodeVideo";

/*
 * El video que se exporta se escribe en un archivo del disco (ver
 * `scratchDirectory.ts`), no en memoria: así un video largo no deja al
 * teléfono sin memoria. Si el navegador no deja, se arma en memoria como
 * antes, y por eso allí la duración máxima es más corta.
 */

/** Cómo terminó: lo de `encodeVideo`, o que el video no cabía en el disco. */
export type ExportVideoResult = EncodeVideoResult | { status: "noSpace" };

/**
 * El archivo de la última exportación de esta pestaña. No se borra al
 * entregar el video, porque la descarga, o la app con la que se compartió,
 * aún pueden estar leyéndolo: se borra al empezar la siguiente, y si la
 * pestaña se cierra antes, al volver a abrir la app
 * (`removeLeftoverScratchFiles`).
 */
let lastExportFile: ScratchFile | null = null;

/** Borra del disco el archivo de la última exportación, si lo hay. */
const removeLastExportFile = async () => {
  const file = lastExportFile;
  lastExportFile = null;
  // Si no se pudiera borrar, no es motivo para que falle la exportación.
  await file?.remove().catch((error: unknown) => console.error(error));
};

/**
 * Un archivo nuevo para la exportación; null si va en memoria, o "noSpace"
 * si no caben `expectedBytes`. Antes se borra lo que ya no hace falta: la
 * exportación anterior y lo que dejaron otras pestañas ya cerradas.
 */
const createExportFile = async (expectedBytes: number) => {
  await removeLastExportFile();
  if (!(await canUseScratchFiles())) return null;
  await removeUnusedScratchFiles();
  // Mejor avisar ahora que fallar con el disco lleno a media exportación.
  if (!(await hasFreeSpace(expectedBytes))) return "noSpace";
  lastExportFile = await createScratchFile("mp4");
  return lastExportFile;
};

/**
 * Da a `encode` dónde escribir el video: un archivo del disco, o null para
 * armarlo en memoria. Si al final no hay un video que entregar (se canceló o
 * falló), el archivo se borra enseguida.
 *
 * `expectedBytes`: lo que puede llegar a ocupar (`estimateVideoBytes`). Si
 * no cabe en el disco, no se empieza.
 */
export const withExportFile = async (
  expectedBytes: number,
  encode: (file: ScratchFile | null) => Promise<EncodeVideoResult>
): Promise<ExportVideoResult> => {
  const file = await createExportFile(expectedBytes);
  if (file === "noSpace") return { status: "noSpace" };
  try {
    const result = await encode(file);
    if (result.status !== "done") await removeLastExportFile();
    return result;
  } catch (error) {
    await removeLastExportFile();
    throw error;
  }
};
