import Konva from "konva/lib/Core";
import type { Layer as KonvaLayer } from "konva/lib/Layer";
import type { Image as KonvaImageNode } from "konva/lib/shapes/Image";
import type { Label as KonvaLabel } from "konva/lib/shapes/Label";
import type { Text as KonvaText } from "konva/lib/shapes/Text";
import type {
  Box,
  Transformer as KonvaTransformer,
} from "konva/lib/shapes/Transformer";
import "konva/lib/shapes/Label";
import "konva/lib/shapes/Line";
import "konva/lib/shapes/Text";
import "konva/lib/shapes/Transformer";
import {
  memo,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  type ReactNode,
  type RefObject,
} from "react";
import {
  Image as KonvaImage,
  Label,
  Layer,
  Line,
  Shape,
  Tag,
  Text,
  Transformer,
} from "react-konva/lib/ReactKonvaCore";
import { gripRotation } from "../elements/angles";
import type { BlurBackdrop } from "../elements/blurBackdrop";
import { gooeyDrawItems, type DrawItem } from "../elements/gooeyGroups";
import { gooeySceneFunc } from "../elements/gooeyShape";
import {
  CANVAS_FILTER_PIXELS,
  ENTERING_FILTER_PIXELS,
} from "../elements/filteredText";
import { imageNodeConfig, textNodeConfig } from "../elements/nodeConfig";
import { endNodeGesture, startNodeGesture } from "../elements/nodeGesture";
import { stickerResolution } from "../elements/stickerResolution";
import { CANVAS_ENTRANCE_PIXELS } from "../elements/textAnimation/enteringText";
import { applyTextFill } from "../elements/textGradient";
import { applyTextMaxWidth, maxTextWidth } from "../elements/textWidth";
import {
  isSameAsAutomaticWidth,
  measureTextWidthLimits,
  type TextWidthLimits,
} from "../elements/textWidthLimits";
import type {
  EditorElement,
  ImageElement,
  Point,
  TextElement,
} from "../model/types";
import { editorStore, useEditorStore } from "../store/editorStore";
import { selectElements, selectVideo } from "../store/selectors";
import { currentAnimationTime } from "./animationClock";
import {
  useFontReady,
  useImageAnimation,
  useLoadedImage,
  useMaxTextWidth,
  useTextEntrance,
  useTextFilterMotion,
} from "./elementHooks";
import { DOCUMENT_LAYER } from "./documentSnapshot";
import { useGuidesStore } from "./guidesStore";
import { MusicCardNode } from "./MusicCardNode";
import { NotificationNode } from "./NotificationNode";
import { PhotoFrameNode } from "./PhotoFrameNode";
import { fitRotateHandle } from "./rotateHandle";
import { enteringTextCount, paintedEntranceSeconds } from "./textEntranceClock";
import {
  fitSideHandle,
  isSideAnchor,
  sideHandlePosition,
  type SideAnchor,
} from "./textSideHandles";
import { useElementHandlers } from "./useElementHandlers";
import { useViewTransform } from "./useViewTransform";
import { useViewStore } from "./viewStore";
import { TimeDateNode } from "./TimeDateNode";
import { WeatherNode } from "./WeatherNode";

/** Un arrastre empieza tras moverse unos píxeles: un toque sigue siendo un toque. */
Konva.dragDistance = 4;

const GUIDE_COLOR = "rgb(255, 59, 96)";
const SELECTION_COLOR = "rgb(68, 171, 255)";

const TEXT_ANCHORS = [
  "top-left",
  "top-right",
  "bottom-left",
  "bottom-right",
  "middle-left",
  "middle-right",
];
const IMAGE_ANCHORS = ["top-left", "top-right", "bottom-left", "bottom-right"];

interface NodeProps<T extends EditorElement> {
  element: T;
  isInteractive: boolean;
  isEditing: boolean;
  handlers: ReturnType<typeof useElementHandlers>;
}

interface TextNodeProps extends NodeProps<TextElement> {
  /** Su caja la pinta su grupo de «Fondo líquido» (`GooeyBackgrounds`). */
  isBackgroundShared: boolean;
  blurBackdrop: BlurBackdrop;
}

const TextNode = memo(function TextNode({
  element,
  isInteractive,
  isEditing,
  isBackgroundShared,
  blurBackdrop,
  handlers,
}: TextNodeProps) {
  const fontReady = useFontReady(element.fontId, element.fontWeight);
  const video = useEditorStore(selectVideo);
  const textRef = useRef<KonvaText>(null);
  const isEntering = useTextEntrance(element, textRef, !isEditing);
  // Con los mismos atributos, un texto con filtro no vuelve a pintar sus letras:
  // seleccionarlo o mover el lienzo no las cambia.
  const config = useMemo(() => {
    // Los que entran a la vez se reparten los píxeles.
    const enteringTogether = Math.max(1, enteringTextCount());
    return textNodeConfig(element, {
      isBackgroundShared,
      backdrop: blurBackdrop,
      filterView: {
        seconds: () => currentAnimationTime(video),
        maxPixels: isEntering
          ? ENTERING_FILTER_PIXELS / enteringTogether
          : CANVAS_FILTER_PIXELS,
      },
      entranceView: isEntering
        ? {
            seconds: () => paintedEntranceSeconds(element.id),
            maxPixels: CANVAS_ENTRANCE_PIXELS / enteringTogether,
          }
        : undefined,
    });
  }, [element, isBackgroundShared, blurBackdrop, video, isEntering]);
  const maxWidth = useMaxTextWidth();
  useTextFilterMotion(element.filter ?? null, textRef, !isEditing);

  // El tope de ancho y el degradado dependen del tamaño que Konva acaba de
  // medir: se aplican después de cada render, en este orden (barato: unos
  // pocos atributos).
  useLayoutEffect(() => {
    const text = textRef.current;
    if (!text) return;
    applyTextMaxWidth(text, element.width, maxWidth);
    applyTextFill(text, element.gradient);
    text.getLayer()?.batchDraw();
  });

  return (
    <Label
      // Al cargar la fuente, el nodo se crea de nuevo y Konva mide bien.
      key={`${element.id}:${fontReady}`}
      {...config.label}
      draggable={isInteractive && !isEditing}
      visible={!isEditing}
      {...handlers.forElement(element)}
    >
      <Tag {...config.tag} />
      <Text ref={textRef} {...config.text} />
    </Label>
  );
});

const ImageNode = memo(function ImageNode({
  element,
  isInteractive,
  handlers,
}: NodeProps<ImageElement>) {
  const nodeRef = useRef<KonvaImageNode>(null);
  // Un sticker no es una imagen: solo lo dibuja su animación.
  const image = useLoadedImage(
    element.animation === "lottie" ? null : element.src
  );
  // Lo que mide en la pantalla (lado mayor, en píxeles del dispositivo), por
  // escalones: el nodo solo se vuelve a renderizar al pasar a otro escalón,
  // no en cada paso del zoom.
  const resolution = useViewStore((state) =>
    stickerResolution(
      Math.max(element.width, element.height) *
        element.scale *
        state.view.scale *
        window.devicePixelRatio
    )
  );
  // Un GIF pinta su fotograma actual; mientras se abre, la imagen quieta.
  const frame = useImageAnimation(element, nodeRef, resolution);
  const shown = frame ?? image;
  if (!shown) return null;
  return (
    <KonvaImage
      ref={nodeRef}
      {...imageNodeConfig(element)}
      image={shown}
      draggable={isInteractive}
      {...handlers.forElement(element)}
    />
  );
});

/**
 * La caja de un texto con «Fondo líquido», fundida con las de su grupo. Va
 * justo antes del Label de su texto (ver `gooeySceneFunc`).
 */
const GooeyBackground = memo(function GooeyBackground({
  group,
  text,
}: {
  group: readonly TextElement[];
  text: TextElement;
}) {
  const sceneFunc = useMemo(() => gooeySceneFunc(group, text), [group, text]);
  return <Shape listening={false} sceneFunc={sceneFunc} />;
});

/** Un gesto con un asa lateral de un texto, mientras dura (ver `textSideHandles`). */
interface TextSideDrag {
  anchor: SideAnchor;
  limits: TextWidthLimits;
  /** Dónde estaba el texto y cuánto medía al empezar el gesto. */
  start: Point;
  startWidth: number;
  /** El ancho que le toca al texto en este paso (lo calcula `boundBox`). */
  width: number;
}

/** Empieza un gesto con un asa lateral: sus límites salen del texto de ahora. */
const startTextSideDrag = (
  label: KonvaLabel,
  anchor: SideAnchor
): TextSideDrag => {
  const text = label.getText();
  const { canvasSize } = editorStore.getState();
  return {
    anchor,
    limits: measureTextWidthLimits(
      text,
      maxTextWidth(canvasSize) / label.scaleY()
    ),
    start: label.position(),
    startWidth: text.width(),
    width: text.width(),
  };
};

/** Pone el texto donde le toca con ese ancho, con el lado contrario al asa quieto. */
const placeForWidth = (
  label: KonvaLabel,
  drag: TextSideDrag,
  width: number
) => {
  label.position(
    sideHandlePosition({
      anchor: drag.anchor,
      start: drag.start,
      startWidth: drag.startWidth,
      width,
      rotation: label.rotation(),
      scale: label.scaleY(),
    })
  );
};

/**
 * Termina un gesto con un asa lateral. Devuelve el ancho que se guarda: `null`
 * (automático) si el texto queda igual que con él.
 */
const endTextSideDrag = (label: KonvaLabel, drag: TextSideDrag) => {
  const text = label.getText();
  const { canvasSize } = editorStore.getState();
  applyTextMaxWidth(text, null, maxTextWidth(canvasSize));
  if (isSameAsAutomaticWidth(drag.width, text.width())) {
    placeForWidth(label, drag, text.width());
    return null;
  }
  text.width(drag.width);
  return drag.width;
};

interface ElementsLayerProps {
  /** Modo Texto: los elementos se pueden seleccionar, mover y transformar. */
  isInteractive: boolean;
  /**
   * Más nodos para la capa sin transformar, encima del marco (el círculo del
   * pincel): así no hace falta otra capa, que es otro <canvas>.
   */
  overlay?: ReactNode;
  /** El marco de selección: lo sigue la barra de acciones del elemento. */
  transformerRef: RefObject<KonvaTransformer | null>;
  /** La capa de los elementos. */
  layerRef: RefObject<KonvaLayer | null>;
  /** Lo que desenfocan las cajas con «Fondo desenfocado» (`useBlurBackdrop`). */
  blurBackdrop: BlurBackdrop;
}

/**
 * Textos e imágenes como nodos de Konva, en coordenadas del documento (la
 * capa lleva la transformación de la vista, como la pintura).
 *
 * El Transformer (marco de selección) va en una capa aparte sin
 * transformar: así sus asas miden lo mismo con cualquier zoom.
 */
const ElementsLayer = ({
  isInteractive,
  overlay,
  transformerRef,
  layerRef,
  blurBackdrop,
}: ElementsLayerProps) => {
  const elements = useEditorStore(selectElements);
  const selectedId = useEditorStore((state) => state.selectedElementId);
  const editingId = useEditorStore((state) => state.editingTextId);
  const sideDragRef = useRef<TextSideDrag | null>(null);
  /** Lo que da `gripRotation` mientras se usa el asa de girar; si no, null. */
  const rotateGripRef = useRef<number | null>(null);
  const guides = useGuidesStore((state) => state);
  const handlers = useElementHandlers();
  useViewTransform(layerRef);

  const drawItems = useMemo(
    () => gooeyDrawItems([...elements].sort((a, b) => a.zIndex - b.zIndex)),
    [elements]
  );
  const selected = elements.find((element) => element.id === selectedId);
  const showTransformer = isInteractive && selected && selectedId !== editingId;

  // Después de cada render: el nodo seleccionado puede haberse creado de nuevo
  // (p. ej. al cargar su fuente), así que se vuelve a enganchar al marco.
  useEffect(() => {
    const transformer = transformerRef.current;
    const layer = layerRef.current;
    if (!transformer || !layer) return;
    const node =
      showTransformer && selectedId
        ? layer.findOne(
            (candidate: Konva.Node) => candidate.id() === selectedId
          )
        : undefined;
    transformer.nodes(node ? [node] : []);
    transformer.getLayer()?.batchDraw();
  });

  /**
   * El marco de cada paso de un gesto. Con un asa lateral de un texto, el
   * ancho no sale de sus límites (`fitSideHandle`); con la de girar, los ángulos
   * rectos lo atraen (`fitRotateHandle`); si no, el marco no encoge de 12 px.
   */
  const boundBox = (oldBox: Box, newBox: Box): Box => {
    const drag = sideDragRef.current;
    const node = transformerRef.current?.nodes()[0];
    if (drag && node) {
      const fit = fitSideHandle(oldBox, newBox, {
        anchor: drag.anchor,
        width: drag.width,
        limits: drag.limits,
        scale: node.getAbsoluteScale().y,
      });
      drag.width = fit.width;
      return fit.box;
    }
    if (rotateGripRef.current !== null) {
      return fitRotateHandle(newBox, rotateGripRef.current);
    }
    return Math.abs(newBox.width) < 12 || Math.abs(newBox.height) < 12
      ? oldBox
      : newBox;
  };

  // Asas laterales de un texto: Konva lo estiró hasta el marco de
  // `boundBox`; se le quita el estirado y se le pone el ancho que le toca.
  const onTransform = () => {
    const drag = sideDragRef.current;
    const node = transformerRef.current?.nodes()[0];
    if (!drag || !node || selected?.whatTask !== "text") return;
    const label = node as KonvaLabel;
    const text = label.getText();
    text.width(drag.width);
    label.scaleX(label.scaleY());
    placeForWidth(label, drag, drag.width);
    // El texto cambia de forma: el degradado se reparte en la nueva caja.
    applyTextFill(text, selected.gradient);
  };

  const onTransformStart = () => {
    const transformer = transformerRef.current;
    const node = transformer?.nodes()[0];
    if (!transformer || !node) return;
    startNodeGesture(node);
    const anchor = transformer.getActiveAnchor();
    if (selected?.whatTask === "text" && isSideAnchor(anchor)) {
      sideDragRef.current = startTextSideDrag(node as KonvaLabel, anchor);
    }
    if (anchor === "rotater") {
      rotateGripRef.current = gripRotation(node.rotation());
    }
  };

  const onTransformEnd = () => {
    const sideDrag = sideDragRef.current;
    sideDragRef.current = null;
    rotateGripRef.current = null;
    const node = transformerRef.current?.nodes()[0];
    if (!node) return;
    endNodeGesture(node);
    if (!selected) return;
    // Solo las asas laterales cambian el ancho. Antes de leer la posición: el
    // texto puede quedar en otra.
    const widthPatch =
      sideDrag && selected.whatTask === "text"
        ? { width: endTextSideDrag(node as KonvaLabel, sideDrag) }
        : {};
    const patch = {
      x: node.x(),
      y: node.y(),
      rotation: node.rotation(),
      scale: node.scaleY(),
    };
    editorStore
      .getState()
      .editElement(selected.id, { ...patch, ...widthPatch });
  };

  return (
    <>
      <Layer ref={layerRef} name={DOCUMENT_LAYER} listening={isInteractive}>
        {drawItems.flatMap((item: DrawItem) => {
          const renderText = (
            text: TextElement,
            isBackgroundShared: boolean
          ) => (
            <TextNode
              key={text.id}
              element={text}
              isInteractive={isInteractive}
              isEditing={text.id === editingId}
              isBackgroundShared={isBackgroundShared}
              blurBackdrop={blurBackdrop}
              handlers={handlers}
            />
          );
          if (item.kind === "gooeyText") {
            // En una lista plana: un texto que entra o sale de un grupo no
            // se crea de nuevo.
            return [
              <GooeyBackground
                key={`gooey:${item.text.id}`}
                group={item.group}
                text={item.text}
              />,
              renderText(item.text, true),
            ];
          }
          const { element } = item;
          if (element.whatTask === "musicCard") {
            return (
              <MusicCardNode
                key={element.id}
                element={element}
                isInteractive={isInteractive}
                handlers={handlers}
              />
            );
          }
          if (element.whatTask === "weather") {
            return (
              <WeatherNode
                key={element.id}
                element={element}
                isInteractive={isInteractive}
                handlers={handlers}
              />
            );
          }
          if (element.whatTask === "notification") {
            return (
              <NotificationNode
                key={element.id}
                element={element}
                isInteractive={isInteractive}
                handlers={handlers}
              />
            );
          }
          if (element.whatTask === "time" || element.whatTask === "date") {
            return (
              <TimeDateNode
                key={element.id}
                element={element}
                isInteractive={isInteractive}
                handlers={handlers}
              />
            );
          }
          if (element.whatTask === "photoFrame") {
            return (
              <PhotoFrameNode
                key={element.id}
                element={element}
                isInteractive={isInteractive}
                handlers={handlers}
              />
            );
          }
          return element.whatTask === "text" ? (
            renderText(element, false)
          ) : (
            <ImageNode
              key={element.id}
              element={element}
              isInteractive={isInteractive}
              isEditing={false}
              handlers={handlers}
            />
          );
        })}
        {guides.vertical.map((x) => (
          <Line
            key={`v${x}`}
            points={[x, -1e5, x, 1e5]}
            stroke={GUIDE_COLOR}
            strokeWidth={1}
            strokeScaleEnabled={false}
            dash={[6, 4]}
            listening={false}
          />
        ))}
        {guides.horizontal.map((y) => (
          <Line
            key={`h${y}`}
            points={[-1e5, y, 1e5, y]}
            stroke={GUIDE_COLOR}
            strokeWidth={1}
            strokeScaleEnabled={false}
            dash={[6, 4]}
            listening={false}
          />
        ))}
      </Layer>
      <Layer listening={isInteractive}>
        <Transformer
          ref={transformerRef}
          visible={Boolean(showTransformer)}
          enabledAnchors={
            selected?.whatTask === "text" ? TEXT_ANCHORS : IMAGE_ANCHORS
          }
          keepRatio
          flipEnabled={false}
          rotateAnchorOffset={28}
          anchorSize={14}
          anchorCornerRadius={7}
          anchorStroke={SELECTION_COLOR}
          anchorFill="#fff"
          borderStroke={SELECTION_COLOR}
          padding={4}
          boundBoxFunc={boundBox}
          onTransformStart={onTransformStart}
          onTransform={onTransform}
          onTransformEnd={onTransformEnd}
        />
        {overlay}
      </Layer>
    </>
  );
};

export default ElementsLayer;
