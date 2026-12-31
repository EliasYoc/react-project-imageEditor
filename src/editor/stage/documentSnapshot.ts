import type { Layer as KonvaLayer } from "konva/lib/Layer";
import type { Stage as KonvaStage } from "konva/lib/Stage";
import type { Size } from "../model/types";
import { editorStore } from "../store/editorStore";
import { drawWithCompleteTexts } from "./textEntranceClock";
import { viewStore } from "./viewStore";

/** El nombre de las capas del lienzo que son el documento (no el marco de selección). */
export const DOCUMENT_LAYER = "documento";

/**
 * Cómo se mezcla una capa con las de debajo: la del resaltador se multiplica
 * (ver `HighlightLayer`), con el CSS de su <canvas>.
 */
export const layerBlend = (layer: KonvaLayer): GlobalCompositeOperation =>
  layer.getNativeCanvasElement().style.mixBlendMode === "multiply"
    ? "multiply"
    : "source-over";

let currentStage: KonvaStage | null = null;

/** El lienzo del que se sacan las miniaturas. Devuelve cómo quitarlo. */
export const setSnapshotStage = (stage: KonvaStage | null) => {
  currentStage = stage;
  return () => {
    currentStage = null;
  };
};

/**
 * El documento tal como se ve ahora, en pequeño: el centro, recortado a la
 * proporción de `size` como hace `object-fit: cover`. Un texto que está
 * entrando sale entero. Es null si aún no hay lienzo.
 *
 * Vuelve a dibujar las capas que ya están en pantalla (los trazos, de su
 * raster), sin importar el zoom: es mucho más rápido que exportar.
 */
export const drawDocumentSnapshot = (size: Size) => {
  if (!currentStage) return null;
  const { canvasSize } = editorStore.getState();
  const { view } = viewStore.getState();
  // Los px de la miniatura que mide un px del documento.
  const cover = Math.max(
    size.width / canvasSize.width,
    size.height / canvasSize.height
  );
  // Lo que se recorta, en coordenadas del lienzo, donde están las capas.
  const crop = {
    width: (size.width / cover) * view.scale,
    height: (size.height / cover) * view.scale,
  };
  const area = {
    ...crop,
    x: view.x + (canvasSize.width * view.scale - crop.width) / 2,
    y: view.y + (canvasSize.height * view.scale - crop.height) / 2,
    pixelRatio: size.width / crop.width,
  };

  const snapshot = document.createElement("canvas");
  snapshot.width = size.width;
  snapshot.height = size.height;
  const context = snapshot.getContext("2d");
  if (!context) return null;
  for (const layer of currentStage.getLayers()) {
    if (!layer.hasName(DOCUMENT_LAYER) || !layer.visible()) continue;
    const layerCanvas = drawWithCompleteTexts(() => layer.toCanvas(area));
    context.globalCompositeOperation = layerBlend(layer);
    context.drawImage(layerCanvas, 0, 0, size.width, size.height);
  }
  return snapshot;
};
