import { useEffect, useState } from "react";
import { useMediaQuery } from "../../../hooks/useMediaQuery";
import { TOUCH_QUERY } from "../../../lib/isTouchDevice";
import { canUseScratchFiles } from "../../../lib/scratchDirectory";
import { maxVideoMinutes } from "../utils/maxVideoMinutes";

/**
 * Cuántos minutos puede durar un video en este equipo, o null mientras se
 * comprueba si el navegador deja escribir en el disco (es un momento).
 */
export const useMaxVideoMinutes = () => {
  const isTouch = useMediaQuery(TOUCH_QUERY);
  const [canWriteToDisk, setCanWriteToDisk] = useState<boolean | null>(null);

  useEffect(() => {
    let isCurrent = true;
    void canUseScratchFiles().then(
      (canWrite) => isCurrent && setCanWriteToDisk(canWrite)
    );
    return () => {
      isCurrent = false;
    };
  }, []);

  return canWriteToDisk === null
    ? null
    : maxVideoMinutes({ canWriteToDisk, isTouch });
};
