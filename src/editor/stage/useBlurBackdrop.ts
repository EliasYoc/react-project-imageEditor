import { SceneCanvas } from "konva/lib/Canvas";
import type { Layer as KonvaLayer } from "konva/lib/Layer";
import { useEffect, useMemo, type RefObject } from "react";
import { createBlurBackdrop } from "../elements/blurBackdrop";
import type { DrawSharp } from "../engine/blur/blurCells";
import type { View } from "../engine/viewport";
import type { Size } from "../model/types";
import { useEditorStore } from "../store/editorStore";
import { selectHasBlurredBox } from "../store/selectors";
import { layerBlend } from "./documentSnapshot";
import { viewStore } from "./viewStore";

type LayerRef = RefObject<KonvaLayer | null>;

/**
 * Mientras cambia el zoom o se desplaza la vista, cada cuánto se vuelve a
 * desenfocar lo de debajo, en milisegundos. La copia no depende de la vista,
 * así que casi nunca haría falta; pero lo de debajo puede cambiar a la vez
 * (un video en marcha), y las capas se repintan igual en los dos casos.
 */
const VIEW_REFRESH_MS = 100;

/**
 * Pinta las capas del lienzo que van debajo de los elementos, en píxeles del
 * documento: sus mismos nodos, así que sale lo que se ve (también el trazo en
 * curso, el fotograma del video o la línea de Comparar).
 */
const createLayersPainter = (layers: readonly LayerRef[]): DrawSharp => {
  let scene: SceneCanvas | null = null;
  return (ctx) => {
    const { width, height } = ctx.canvas;
    scene ??= new SceneCanvas({ width: 0, height: 0, pixelRatio: 1 });
    scene.setSizeIfChanged(width, height);
    const sceneContext = scene.getContext()._context;
    for (const { current: layer } of layers) {
      if (!layer?.visible()) continue;
      // Cada capa, en su canvas: el borrador en curso solo quita pintura.
      sceneContext.setTransform(1, 0, 0, 1, 0, 0);
      sceneContext.clearRect(0, 0, width, height);
      sceneContext.setTransform(ctx.getTransform());
      for (const node of layer.getChildren()) node.drawScene(scene, layer);
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalCompositeOperation = layerBlend(layer);
      ctx.drawImage(scene._canvas, 0, 0);
      ctx.restore();
    }
  };
};

interface BlurBackdropOptions {
  canvasSize: Size;
  backgroundLayerRef: LayerRef;
  highlightLayerRef: LayerRef;
  paintLayerRef: LayerRef;
  /** La capa de los elementos: se repinta cuando cambia lo de debajo. */
  elementsLayerRef: LayerRef;
  /** La capa del resaltador se monta después que las otras. */
  hasHighlightLayer: boolean;
}

/**
 * Lo que desenfocan las cajas con «Fondo desenfocado» en el lienzo. Si algún
 * texto lo usa, cada vez que Konva pinta una de las capas de debajo se vuelve
 * a desenfocar y se repintan los elementos. Sin ninguno, no hace nada.
 */
export const useBlurBackdrop = ({
  canvasSize,
  backgroundLayerRef,
  highlightLayerRef,
  paintLayerRef,
  elementsLayerRef,
  hasHighlightLayer,
}: BlurBackdropOptions) => {
  const hasBlurredBox = useEditorStore(selectHasBlurredBox);
  const blurBackdrop = useMemo(
    () =>
      createBlurBackdrop(
        canvasSize,
        createLayersPainter([
          backgroundLayerRef,
          highlightLayerRef,
          paintLayerRef,
        ])
      ),
    [canvasSize, backgroundLayerRef, highlightLayerRef, paintLayerRef]
  );

  useEffect(
    function followLayersBelow() {
      if (!hasBlurredBox) return;
      let timer: number | undefined;
      const refresh = () => {
        window.clearTimeout(timer);
        timer = undefined;
        blurBackdrop.invalidate();
        elementsLayerRef.current?.batchDraw();
      };
      const refreshSoon = () => {
        timer ??= window.setTimeout(refresh, VIEW_REFRESH_MS);
      };
      const layers = [backgroundLayerRef, highlightLayerRef, paintLayerRef]
        .map((ref) => ref.current)
        .filter((layer) => layer !== null);
      const paintedViews = new Map<KonvaLayer, View>();
      for (const layer of layers) {
        layer.on("draw.blurBackdrop", () => {
          const { view } = viewStore.getState();
          const isSameView = paintedViews.get(layer) === view;
          paintedViews.set(layer, view);
          if (isSameView) refresh();
          else refreshSoon();
        });
      }
      const elementsLayer = elementsLayerRef.current;
      elementsLayer?.on("draw.blurBackdrop", blurBackdrop.releaseUnused);
      refresh();
      return () => {
        window.clearTimeout(timer);
        for (const layer of layers) layer.off("draw.blurBackdrop");
        elementsLayer?.off("draw.blurBackdrop");
      };
    },
    [
      hasBlurredBox,
      hasHighlightLayer,
      blurBackdrop,
      backgroundLayerRef,
      highlightLayerRef,
      paintLayerRef,
      elementsLayerRef,
    ]
  );

  return blurBackdrop;
};
