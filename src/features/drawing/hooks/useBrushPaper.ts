import { useEffect, useState } from "react";
import {
  getBrushPaper,
  preloadPaper,
} from "../../../editor/engine/brushes/grainPapers";
import type { BrushPresetId } from "../../../editor/model/types";

/**
 * Cuánto se espera al papel antes de pintar sin él, en ms. El generado, que
 * lo sustituye, tarda en hacerse, y la vista previa se vería cambiar.
 */
const PATIENCE_MS = 400;

/**
 * "waiting": está al llegar. "late": tarda, así que se pinta con el generado.
 * "settled": ya no hay que esperarlo (llegó, falló o el pincel no usa papel).
 */
export type PaperStatus = "waiting" | "late" | "settled";

/**
 * Descarga el papel del pincel `presetId`, si lo tiene, y dice cómo va. La
 * vista previa se vuelve a pintar cuando cambia.
 */
export const useBrushPaper = (presetId: BrushPresetId): PaperStatus => {
  const paper = getBrushPaper(presetId);
  const [status, setStatus] = useState<PaperStatus>(
    paper ? "waiting" : "settled"
  );

  useEffect(
    function waitForPaper() {
      if (!paper) return;
      let isMounted = true;
      const timer = setTimeout(() => setStatus("late"), PATIENCE_MS);
      void preloadPaper(paper).then(() => {
        clearTimeout(timer);
        if (isMounted) setStatus("settled");
      });
      return () => {
        isMounted = false;
        clearTimeout(timer);
      };
    },
    [paper]
  );

  return status;
};
