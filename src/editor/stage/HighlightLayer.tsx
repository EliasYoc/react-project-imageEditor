import type { Layer as KonvaLayer } from "konva/lib/Layer";
import type { Image as KonvaImageNode } from "konva/lib/shapes/Image";
import "konva/lib/shapes/Image";
import { useLayoutEffect, type RefObject } from "react";
import { Image as KonvaImage, Layer } from "react-konva/lib/ReactKonvaCore";
import type { Size } from "../model/types";
import { editorStore } from "../store/editorStore";
import { selectHasHighlightStrokes } from "../store/selectors";
import { DOCUMENT_LAYER } from "./documentSnapshot";
import { useViewTransform } from "./useViewTransform";

interface HighlightLayerProps {
  layerRef: RefObject<KonvaLayer | null>;
  /** Nodo del trazo en curso en esta capa (ver `strokeSession`). */
  liveNodeRef: RefObject<KonvaImageNode | null>;
  /** Raster con los trazos terminados del resaltador. */
  raster: HTMLCanvasElement;
  /** Canvas del trazo en curso, compartido con la capa de pintura. */
  liveCanvas: HTMLCanvasElement;
  canvasSize: Size;
}

/**
 * La capa del resaltador. Su <canvas> se MULTIPLICA con lo que tiene debajo
 * (el fondo): el blanco no cambia nada y el color tiñe la foto sin taparla.
 *
 * EditorStage la monta solo cuando hace falta (ver `selectNeedsHighlightLayer`):
 * cada capa es un <canvas> del tamaño de la pantalla, que ocupa memoria
 * aunque esté vacío y oculto. Por eso lo que necesita la capa se le pone al
 * montarse, aquí, y no al abrir el editor.
 */
const HighlightLayer = ({
  layerRef,
  liveNodeRef,
  raster,
  liveCanvas,
  canvasSize,
}: HighlightLayerProps) => {
  useViewTransform(layerRef);

  useLayoutEffect(
    function prepareLayer() {
      const layer = layerRef.current;
      if (!layer) return;
      layer.getNativeCanvasElement().style.mixBlendMode = "multiply";
      // Sin trazos, no se compone (ni se multiplica) en cada frame.
      layer.visible(selectHasHighlightStrokes(editorStore.getState()));
    },
    [layerRef]
  );

  return (
    <Layer ref={layerRef} name={DOCUMENT_LAYER} listening={false}>
      <KonvaImage
        image={raster}
        width={canvasSize.width}
        height={canvasSize.height}
      />
      <KonvaImage
        ref={liveNodeRef}
        image={liveCanvas}
        width={canvasSize.width}
        height={canvasSize.height}
        visible={false}
      />
    </Layer>
  );
};

export default HighlightLayer;
