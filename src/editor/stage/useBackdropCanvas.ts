import type { Layer as KonvaLayer } from "konva/lib/Layer";
import { useCallback, useEffect, useState, type RefObject } from "react";
import { createCanvas, get2dContext, resizeCanvas } from "../../lib/canvas";
import { paintFill } from "../engine/fill/paintFill";
import type { Fill, Size } from "../model/types";
import { editorStore, useEditorStore } from "../store/editorStore";
import { selectVideo } from "../store/selectors";
import { currentAnimationTime } from "./animationClock";

/** Lo que mide el canvas mientras no se usa: así no ocupa memoria. */
const UNUSED_SIZE: Size = { width: 1, height: 1 };

/**
 * La capa de degradado, manchas o filtro: un canvas del tamaño del documento
 * que se repinta al cambiar (no se crea uno nuevo en cada movimiento de un
 * control). Al repintarlo se pide un frame a la capa de fondo de Konva, que lo
 * muestra. Un filtro de foto pinta en él la copia de la foto del lienzo,
 * filtrada.
 *
 * Un color liso no lo usa: `EditorStage` lo pinta con un rectángulo. Sus
 * píxeles ocupan ancho × alto × 4 bytes (14 MB en un lienzo de 1440 × 2560),
 * así que solo tiene el tamaño del documento mientras hace falta.
 *
 * Devuelve el canvas y `paintFillAt`, que lo repinta como se ve a los
 * `seconds` segundos (para el degradado de manchas y los filtros animados).
 */
export const useBackdropCanvas = (
  canvasSize: Size,
  fill: Fill | null,
  backgroundLayerRef: RefObject<KonvaLayer | null>
) => {
  const [fillCanvas] = useState(() => createCanvas(UNUSED_SIZE));
  const photo = useEditorStore((state) => state.photo.preview);
  const needsCanvas = fill !== null && fill.kind !== "color";

  const paintFillAt = useCallback(
    (seconds: number) => {
      if (!fill || !needsCanvas) return;
      const ctx = get2dContext(fillCanvas);
      ctx.clearRect(0, 0, fillCanvas.width, fillCanvas.height);
      paintFill(ctx, fill, canvasSize, seconds, photo, "canvas");
      backgroundLayerRef.current?.batchDraw();
    },
    [fillCanvas, fill, needsCanvas, canvasSize, photo, backgroundLayerRef]
  );

  // Va antes de `paintBackdrop` (los efectos van en orden): el canvas ya
  // tiene su tamaño cuando se pinta en él.
  useEffect(
    function reserveCanvasWhileNeeded() {
      if (!needsCanvas) return;
      resizeCanvas(fillCanvas, canvasSize);
      return () => resizeCanvas(fillCanvas, UNUSED_SIZE);
    },
    [fillCanvas, needsCanvas, canvasSize]
  );

  useEffect(
    function paintBackdrop() {
      paintFillAt(currentAnimationTime(selectVideo(editorStore.getState())));
    },
    [paintFillAt]
  );

  return { fillCanvas, paintFillAt };
};
