import type { Group as KonvaGroup } from "konva/lib/Group";
import type { Layer as KonvaLayer } from "konva/lib/Layer";
import { useEffect, type RefObject } from "react";
import type { Size } from "../model/types";
import { comparisonStore, type ComparisonState } from "./comparisonStore";

/**
 * Al comparar un filtro con la foto original, recorta la capa del relleno
 * desde la línea hacia la derecha: a la izquierda se ve la foto que tiene
 * debajo. Va fuera de React, como la vista: mover la línea solo vuelve a
 * componer la capa de fondo, sin volver a pintar el filtro.
 */
export const useComparisonClip = (
  fillGroupRef: RefObject<KonvaGroup | null>,
  backgroundLayerRef: RefObject<KonvaLayer | null>,
  canvasSize: Size
) => {
  useEffect(
    function clipFillWhileComparing() {
      const clip = ({ isComparing, split }: ComparisonState) => {
        const group = fillGroupRef.current;
        if (!group) return;
        const { width, height } = canvasSize;
        const left = isComparing ? split * width : 0;
        group.clip({ x: left, y: 0, width: width - left, height });
        backgroundLayerRef.current?.batchDraw();
      };
      clip(comparisonStore.getState());
      return comparisonStore.subscribe(clip);
    },
    [fillGroupRef, backgroundLayerRef, canvasSize]
  );
};
