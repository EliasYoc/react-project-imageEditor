import { useEffect, useState } from "react";
import {
  getBrushPaper,
  preloadPaper,
  type PaperName,
} from "../../../editor/engine/brushes/grainPapers";
import type { BrushPresetId } from "../../../editor/model/types";

/**
 * Descarga el papel del pincel `presetId`, si lo tiene, y avisa cuando ya
 * no hay que esperarlo (llegó o falló): devuelve true desde entonces, o
 * siempre si el pincel no usa papel. La vista previa se vuelve a pintar con
 * ese cambio, con el papel de verdad.
 */
export const useBrushPaper = (presetId: BrushPresetId) => {
  const paper = getBrushPaper(presetId);
  const [settledPaper, setSettledPaper] = useState<PaperName>();

  useEffect(
    function waitForPaper() {
      if (!paper) return;
      let isMounted = true;
      void preloadPaper(paper).then(() => {
        if (isMounted) setSettledPaper(paper);
      });
      return () => {
        isMounted = false;
      };
    },
    [paper]
  );

  return !paper || settledPaper === paper;
};
