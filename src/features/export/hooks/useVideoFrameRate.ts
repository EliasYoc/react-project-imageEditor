import { useEffect, useState } from "react";
import { readVideoFrameRate } from "../utils/exportVideo";

interface ReadFrameRate {
  file: File;
  /** null si no se pudo leer. */
  frameRate: number | null;
}

/**
 * Los fotogramas por segundo del video `file` (de media), o null mientras se
 * leen o si no se pueden leer.
 *
 * Se leen la primera vez que `shouldRead` es true (al abrir el diálogo de
 * exportar), no al abrir el video: así mediabunny, que los lee, solo se
 * descarga si se va a exportar. Después quedan guardados para ese archivo.
 */
export const useVideoFrameRate = (file: File | null, shouldRead: boolean) => {
  const [read, setRead] = useState<ReadFrameRate | null>(null);
  const isRead = file !== null && read?.file === file;

  useEffect(() => {
    if (!file || !shouldRead || isRead) return;
    let isCurrent = true;
    void readVideoFrameRate(file)
      .catch((error: unknown) => {
        // Se exporta igual, con los fotogramas del original.
        console.error(error);
        return null;
      })
      .then((frameRate) => {
        if (isCurrent) setRead({ file, frameRate });
      });
    return () => {
      isCurrent = false;
    };
  }, [file, shouldRead, isRead]);

  return isRead ? read.frameRate : null;
};
