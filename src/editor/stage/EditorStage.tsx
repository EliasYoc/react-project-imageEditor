import type { Group as KonvaGroup } from "konva/lib/Group";
import type { KonvaEventObject } from "konva/lib/Node";
import type { Stage as KonvaStage } from "konva/lib/Stage";
import type { Layer as KonvaLayer } from "konva/lib/Layer";
import type { Image as KonvaImageNode } from "konva/lib/shapes/Image";
import type { Transformer as KonvaTransformer } from "konva/lib/shapes/Transformer";
import "konva/lib/shapes/Circle";
import "konva/lib/shapes/Image";
import "konva/lib/shapes/Rect";
import {
  useCallback,
  useDeferredValue,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
// Versión mínima de react-konva: solo se registran las formas que se usan
// (Circle, Image y Rect, arriba) en lugar de todas las de Konva.
import {
  Circle,
  Group,
  Image as KonvaImage,
  Layer,
  Rect,
  Stage,
} from "react-konva/lib/ReactKonvaCore";
import { useResizeObserver } from "../../hooks/useResizeObserver";
import { whilePressed } from "../../lib/whilePressed";
import { rgbaToCss } from "../model/color";
import type { Point, Size } from "../model/types";
import { editorStore, useEditorStore } from "../store/editorStore";
import {
  selectBackgroundImage,
  selectElements,
  selectHasHighlightStrokes,
  selectNeedsHighlightLayer,
  selectStrokeLayers,
  selectVideo,
} from "../store/selectors";
import { holdAnimations } from "./animationClock";
import { markDeselectingEvent } from "./deselectingEvents";
import { DOCUMENT_LAYER, setSnapshotStage } from "./documentSnapshot";
import { elementAtPoint } from "./elementAtPoint";
import styles from "./EditorStage.module.css";
import { startElementPinch, type Touch } from "./elementPinch";
import ElementsLayer from "./ElementsLayer";
import HighlightLayer from "./HighlightLayer";
import SelectionOverlay from "./SelectionOverlay";
import TextEditorOverlay from "./textEditor/TextEditorOverlay";
import { useAnimatedBackdrop } from "./useAnimatedBackdrop";
import { useBackdropCanvas } from "./useBackdropCanvas";
import { useVideoAudioPlayback } from "./videoAudioPlayback";
import { useVideoClipPlayback } from "./videoClipPlayback";
import { useBackgroundBlur } from "./useBackgroundBlur";
import { useBlurBackdrop } from "./useBlurBackdrop";
import { useActivity } from "../hooks/useActivity";
import { usePaintRasters } from "./usePaintRasters";
import { useViewTransform } from "./useViewTransform";
import { useStageInput } from "./useStageInput";
import { StageOverlaySlot } from "./StageOverlayPortal";
import { useComparisonClip } from "./useComparisonClip";
import { onVideoFrame } from "./videoFrames";
import { useViewStore, viewStore } from "./viewStore";

interface EditorStageProps {
  selectionBar?: ReactNode;
  /** Un toque en el lienzo en la sección Reproductor. Una función estable. */
  onPlayerTap?: () => void;
}

/**
 * Lienzo del editor con Konva.
 *
 * Tres capas (cada Layer de Konva es su propio <canvas>):
 * - fondo: la foto, el video (Konva pinta el fotograma actual del `<video>`)
 *   o un rectángulo blanco, la capa de color o degradado y, donde pasó el
 *   pincel de desenfoque, ese mismo fondo desenfocado;
 * - resaltador: sus trazos, en un raster aparte cuyo <canvas> se MULTIPLICA
 *   con el fondo (`mix-blend-mode`): tiñe la foto como un rotulador real.
 *   Se monta al elegir el resaltador (ver HighlightLayer);
 * - pintura: los trazos terminados (raster en caché) y el trazo en curso.
 *   Al estar separadas, el borrador quita pintura sin tocar la foto.
 *
 * Encima, los textos e imágenes (ElementsLayer) y su capa sin transformar,
 * con el marco de selección y el círculo del tamaño del pincel. En total
 * cinco capas: Konva recomienda no pasar de ahí (cada una es un <canvas>).
 * Los elementos solo escuchan el puntero en modo Texto; en modo Dibujar, un
 * clic sobre uno pasa a modo Texto con él seleccionado (`elementAtPoint`). En
 * Reproductor no se dibuja ni se selecciona: un toque es `onPlayerTap`.
 *
 * Todas las capas del documento se dibujan con la transformación de la vista
 * (posición y escala), así que todo se guarda en coordenadas del documento.
 *
 * `selectionBar` (las acciones del elemento seleccionado) flota debajo del
 * marco de selección (ver SelectionOverlay). Va fuera del área del lienzo:
 * tocarla no dibuja, no desplaza la vista ni la oculta. Debajo de ella, el
 * sitio donde otras partes de la app pintan sobre el lienzo (ver
 * `StageOverlayPortal`; p. ej. la línea de Comparar de los filtros).
 */
const EditorStage = ({ selectionBar, onPlayerTap }: EditorStageProps) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<KonvaStage>(null);
  const transformerRef = useRef<KonvaTransformer>(null);
  const paintLayerRef = useRef<KonvaLayer>(null);
  const highlightLayerRef = useRef<KonvaLayer>(null);
  const backgroundLayerRef = useRef<KonvaLayer>(null);
  const elementsLayerRef = useRef<KonvaLayer>(null);
  const liveNodeRef = useRef<KonvaImageNode>(null);
  const paintRasterNodeRef = useRef<KonvaImageNode>(null);
  const highlightLiveNodeRef = useRef<KonvaImageNode>(null);
  const cursorRef = useRef<KonvaGroup>(null);
  const fillGroupRef = useRef<KonvaGroup>(null);

  const canvasSize = useEditorStore((state) => state.canvasSize);
  const background = useEditorStore(selectBackgroundImage);
  const video = useEditorStore(selectVideo);
  useVideoClipPlayback(video);
  useVideoAudioPlayback(video);
  const backdrop = useEditorStore((state) => state.backdrop);
  const isDrawing = useActivity("isDrawing");
  const isEditingElements = useEditorStore((state) => state.mode === "text");
  const isInPlayer = useEditorStore((state) => state.mode === "player");
  const stageSize = useViewStore((state) => state.stageSize);

  const { getScratch, raster, highlightRaster, liveCanvas } =
    usePaintRasters(canvasSize);
  const { fillCanvas, paintFillAt } = useBackdropCanvas(
    canvasSize,
    backdrop.fill,
    backgroundLayerRef
  );
  const { backgroundBlur, blurNodeRef, showBackgroundBlur, liveBlur } =
    useBackgroundBlur({
      canvasSize,
      getScratch,
      raster,
      highlightRaster,
      fillCanvas,
      backgroundLayerRef,
      background,
      backdrop,
    });
  useAnimatedBackdrop({ fill: backdrop.fill, paintFillAt, backgroundBlur });
  useComparisonClip(fillGroupRef, backgroundLayerRef, canvasSize);
  const fillNodeProps = {
    width: canvasSize.width,
    height: canvasSize.height,
    opacity: backdrop.opacity,
    // El modo de fusión solo tiene sentido sobre una foto o un video.
    globalCompositeOperation: background ? backdrop.blend : "source-over",
  } as const;

  // batchDraw agrupa las peticiones y pinta una sola vez por frame.
  const requestDraw = useCallback(() => {
    // Un borrador en curso quita también el desenfoque del fondo.
    if (backgroundBlur.needsLiveRefresh) {
      backgroundBlur.refresh();
      backgroundLayerRef.current?.batchDraw();
    }
    paintLayerRef.current?.batchDraw();
    highlightLayerRef.current?.batchDraw();
  }, [backgroundBlur]);

  // Las capas del documento siguen la vista fuera de React (la del
  // resaltador, desde HighlightLayer).
  useViewTransform(backgroundLayerRef);
  useViewTransform(paintLayerRef);

  // La capa del resaltador se monta cuando hace falta y sigue montada hasta
  // el siguiente documento (un `canvasSize` nuevo, como los rasters): así
  // deshacer y rehacer no la crean y destruyen cada vez.
  const needsHighlightLayer = useEditorStore(selectNeedsHighlightLayer);
  const [highlightLayerDocument, setHighlightLayerDocument] =
    useState<Size | null>(null);
  if (needsHighlightLayer && highlightLayerDocument !== canvasSize) {
    setHighlightLayerDocument(canvasSize);
  }
  // Se monta después de pintar la respuesta al toque (la tarjeta del pincel
  // marcada): crearla costaba ~30 ms más en un móvil lento (CPU ×6). Da
  // tiempo de sobra antes del primer trazo, y si no, el trazo se guarda igual
  // y se ve al montarse la capa.
  const hasHighlightLayer = useDeferredValue(
    needsHighlightLayer || highlightLayerDocument === canvasSize
  );

  const blurBackdrop = useBlurBackdrop({
    canvasSize,
    backgroundLayerRef,
    highlightLayerRef,
    paintLayerRef,
    elementsLayerRef,
    hasHighlightLayer,
  });

  useResizeObserver(containerRef, function measureStage({ contentRect }) {
    const { width, height } = contentRect;
    viewStore.getState().setStageSize({ width, height });
  });

  useEffect(
    function fitNewDocument() {
      viewStore.getState().fitToScreen();
    },
    [canvasSize]
  );

  useEffect(
    function syncPaintWithStore() {
      // Fuera de React: los trazos no pasan por el render, el raster se pone
      // al día directamente cuando cambia el documento (dibujar, deshacer...).
      const sync = () => {
        const state = editorStore.getState();
        const { paint, highlight, blur } = selectStrokeLayers(state);
        raster.sync(paint);
        highlightRaster.sync(highlight);
        // Sin resaltador, su capa no se compone (ni se multiplica) en cada frame.
        highlightLayerRef.current?.visible(selectHasHighlightStrokes(state));
        backgroundBlur.sync(blur);
        showBackgroundBlur();
        requestDraw();
      };
      sync();
      return editorStore.subscribe((state, previous) => {
        // Con otro documento, estos rasters se tiran: los nuevos se pintan al
        // montarse. Al abrir un dibujo guardado, todos los trazos se pintaban
        // dos veces.
        if (state.canvasSize !== canvasSize) return;
        if (state.log !== previous.log) sync();
      });
    },
    [
      raster,
      highlightRaster,
      backgroundBlur,
      showBackgroundBlur,
      requestDraw,
      canvasSize,
    ]
  );

  useEffect(() => setSnapshotStage(stageRef.current), []);

  // Un pellizco suelta el elemento que Konva estuviera arrastrando.
  const stopElementDrags = useCallback(() => {
    for (const node of stageRef.current?.find(
      (candidate: { isDragging: () => boolean }) => candidate.isDragging()
    ) ?? []) {
      node.stopDrag();
    }
  }, []);

  // Pellizcar el elemento seleccionado lo escala y lo gira (en vez de zoom).
  const pinchSelectedElement = useCallback(
    (elementId: string, touches: [Touch, Touch]) => {
      const stage = stageRef.current;
      if (!stage) return null;
      return startElementPinch(
        stage,
        elementId,
        viewStore.getState().view,
        touches
      );
    },
    []
  );

  // Modo Dibujar: qué elemento hay bajo un clic (ver `useStageInput`).
  const findElementAt = useCallback((point: Point) => {
    const stage = stageRef.current;
    if (!stage) return null;
    return elementAtPoint(stage, selectElements(editorStore.getState()), point);
  }, []);

  useEffect(function holdAnimationsWhilePressed() {
    const stageArea = containerRef.current;
    if (!stageArea) return;
    // Pintar un sticker pesado, en el móvil, quita tiempo al trazo, al
    // arrastre y al pellizco, que se notaban lentos: mientras se aprieta el
    // lienzo, los GIFs y los stickers se quedan quietos.
    return whilePressed(stageArea, holdAnimations);
  }, []);

  useEffect(
    function followVideoFrames() {
      if (!video) return;
      // Fuera de React, como los trazos: en cada fotograma nuevo se repinta
      // la capa de fondo (Konva vuelve a leer el `<video>`) y, si hay trazos
      // de desenfoque, se rehace la copia desenfocada del fondo.
      return onVideoFrame(video.element, () => {
        backgroundBlur.invalidateBackground();
        backgroundLayerRef.current?.batchDraw();
      });
    },
    [video, backgroundBlur]
  );

  useStageInput({
    containerRef,
    canDraw: isDrawing,
    canNavigate: isDrawing || isEditingElements || isInPlayer,
    liveCanvas,
    liveNodeRef,
    highlightLiveNodeRef,
    paintRasterNodeRef,
    cursorRef,
    requestDraw,
    liveBlur,
    onPinchStart: stopElementDrags,
    startElementPinch: isEditingElements ? pinchSelectedElement : undefined,
    findElementAt: isDrawing ? findElementAt : undefined,
    onTap: isInPlayer ? onPlayerTap : undefined,
  });

  // Tocar el fondo (fuera de cualquier elemento) quita la selección. Solo el
  // primer dedo: el segundo de un pellizco puede caer fuera del elemento que
  // se está pellizcando. Konva lo avisa también en Dibujar, donde ese toque
  // dibuja; en modo Texto pasa a Dibujar, pero ese toque no debe dibujar.
  const onStagePointerDown = (event: KonvaEventObject<PointerEvent>) => {
    if (event.evt.isPrimary && event.target === event.target.getStage()) {
      if (isEditingElements) markDeselectingEvent(event.evt);
      editorStore.getState().selectElement(null);
    }
  };

  return (
    <>
      <div
        ref={containerRef}
        className={styles.stage}
        data-drawing={isDrawing || undefined}
        data-tappable={isInPlayer || undefined}
      >
        <Stage
          ref={stageRef}
          width={stageSize.width}
          height={stageSize.height}
          listening={isEditingElements}
          onPointerDown={onStagePointerDown}
        >
          <Layer
            ref={backgroundLayerRef}
            name={DOCUMENT_LAYER}
            listening={false}
          >
            {background ? (
              <KonvaImage
                image={background}
                width={canvasSize.width}
                height={canvasSize.height}
              />
            ) : (
              <Rect
                width={canvasSize.width}
                height={canvasSize.height}
                fill="white"
              />
            )}
            {/* Sin foto ni video es el fondo del lienzo; con uno de ellos, un
              filtro encima. Un color liso es un rectángulo, que no ocupa
              memoria; lo demás se pinta en un canvas (useBackdropCanvas).
              Al comparar un filtro, el grupo lo recorta (useComparisonClip). */}
            <Group ref={fillGroupRef}>
              {backdrop.fill?.kind === "color" && (
                <Rect
                  {...fillNodeProps}
                  fill={rgbaToCss(backdrop.fill.color)}
                />
              )}
              {backdrop.fill && backdrop.fill.kind !== "color" && (
                <KonvaImage {...fillNodeProps} image={fillCanvas} />
              )}
            </Group>
            {/* El fondo desenfocado, solo donde pasó el pincel de desenfoque
              (ver backgroundBlur.ts). Su imagen se pone desde fuera de React. */}
            <KonvaImage
              ref={blurNodeRef}
              image={undefined}
              width={canvasSize.width}
              height={canvasSize.height}
              visible={false}
            />
          </Layer>
          {hasHighlightLayer && (
            <HighlightLayer
              layerRef={highlightLayerRef}
              liveNodeRef={highlightLiveNodeRef}
              raster={highlightRaster.canvas}
              liveCanvas={liveCanvas}
              canvasSize={canvasSize}
            />
          )}
          <Layer ref={paintLayerRef} name={DOCUMENT_LAYER} listening={false}>
            <KonvaImage
              ref={paintRasterNodeRef}
              image={raster.canvas}
              width={canvasSize.width}
              height={canvasSize.height}
            />
            <KonvaImage
              ref={liveNodeRef}
              image={liveCanvas}
              width={canvasSize.width}
              height={canvasSize.height}
            />
          </Layer>
          <ElementsLayer
            isInteractive={isEditingElements}
            transformerRef={transformerRef}
            layerRef={elementsLayerRef}
            blurBackdrop={blurBackdrop}
            overlay={
              // Dos círculos (blanco y negro) para que se vea sobre cualquier color.
              <Group ref={cursorRef} visible={false} listening={false}>
                <Circle
                  radius={1}
                  stroke="rgba(255, 255, 255, 0.9)"
                  strokeWidth={3}
                />
                <Circle
                  radius={1}
                  stroke="rgba(0, 0, 0, 0.9)"
                  strokeWidth={1}
                />
              </Group>
            }
          />
        </Stage>
        <TextEditorOverlay />
      </div>
      <StageOverlaySlot />
      {selectionBar && (
        <SelectionOverlay
          transformerRef={transformerRef}
          stageAreaRef={containerRef}
        >
          {selectionBar}
        </SelectionOverlay>
      )}
    </>
  );
};

export default EditorStage;
