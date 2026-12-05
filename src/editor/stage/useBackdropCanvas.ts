import type { Layer as KonvaLayer } from "konva/lib/Layer";
import { useCallback, useEffect, useMemo, type RefObject } from "react";
import { createCanvas, get2dContext } from "../../lib/canvas";
import { paintFill } from "../engine/fill/paintFill";
import type { Fill, Size } from "../model/types";
import { editorStore } from "../store/editorStore";
import { selectVideo } from "../store/selectors";
import { currentAnimationTime } from "./animationClock";

/**
 * La capa de color o degradado: un canvas por tamaño de documento que se
 * repinta al cambiar (no se crea uno nuevo en cada movimiento de un control).
 * Al repintarlo se pide un frame a la capa de fondo de Konva, que lo muestra.
 *
 * Devuelve el canvas y `paintFillAt`, que lo repinta como se ve a los
 * `seconds` segundos (para el degradado de manchas animado).
 */
export const useBackdropCanvas = (
  canvasSize: Size,
  fill: Fill | null,
  backgroundLayerRef: RefObject<KonvaLayer | null>
) => {
  const fillCanvas = useMemo(() => createCanvas(canvasSize), [canvasSize]);

  const paintFillAt = useCallback(
    (seconds: number) => {
      const ctx = get2dContext(fillCanvas);
      ctx.clearRect(0, 0, fillCanvas.width, fillCanvas.height);
      if (fill) paintFill(ctx, fill, canvasSize, seconds);
      backgroundLayerRef.current?.batchDraw();
    },
    [fillCanvas, fill, canvasSize, backgroundLayerRef]
  );

  useEffect(
    function paintBackdrop() {
      paintFillAt(currentAnimationTime(selectVideo(editorStore.getState())));
    },
    [paintFillAt]
  );

  return { fillCanvas, paintFillAt };
};
