import { Layer } from "konva/lib/Layer";
import type { Text as KonvaText } from "konva/lib/shapes/Text";
import { Stage } from "konva/lib/Stage";
import {
  useCallback,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  type RefObject,
} from "react";
import { releaseUnusedTexts } from "../../../editor/elements/filteredText";
import {
  CANVAS_ENTRANCE_PIXELS,
  entranceEndOf,
  releaseFinishedEntrances,
} from "../../../editor/elements/textAnimation/enteringText";
import { textBleed } from "../../../editor/elements/textBleed";
import { createTextLabel } from "../../../editor/elements/textShape";
import type { TextElement } from "../../../editor/model/types";
import {
  useFontReady,
  useMaxTextWidth,
} from "../../../editor/stage/elementHooks";
import { useResizeObserver } from "../../../hooks/useResizeObserver";
import { PREVIEW_HEIGHT, PREVIEW_PADDING } from "../constants/textPreview";
import {
  previewAnimation,
  previewLayout,
  previewText,
} from "../utils/textPreview";

/** El segundo de la entrada de un texto que está quieto: entero. */
const AT_REST = Infinity;

/** La escena de la vista previa. */
interface PreviewScene {
  stage: Stage;
  layer: Layer;
  /** Las letras que se ven; null hasta que se pintan. */
  letters: KonvaText | null;
}

/**
 * Pinta `text` en un Stage de Konva propio dentro de `hostRef`, ajustado a su
 * ancho. Lo vuelve a pintar cuando cambia el texto, cuando llega su fuente y
 * cuando cambia el ancho del panel. Al cambiar algo de su animación, entra con
 * ella una vez.
 */
export const useTextPreview = (
  hostRef: RefObject<HTMLDivElement | null>,
  text: TextElement
) => {
  const sceneRef = useRef<PreviewScene | null>(null);
  /** El segundo por el que va su entrada. */
  const secondsRef = useRef(AT_REST);
  const isFontReady = useFontReady(text.fontId, text.fontWeight);
  // El mismo tope de ancho que en el lienzo: se reparte en las mismas líneas.
  const maxWidth = useMaxTextWidth();

  useLayoutEffect(
    function createScene() {
      const host = hostRef.current;
      if (!host) return;
      const stage = new Stage({
        container: host,
        width: host.clientWidth,
        height: PREVIEW_HEIGHT,
      });
      // Sin eventos: es solo para mirar.
      const layer = new Layer({ listening: false });
      stage.add(layer);
      sceneRef.current = { stage, layer, letters: null };
      return () => {
        stage.destroy();
        sceneRef.current = null;
        releaseFinishedEntrances();
      };
    },
    [hostRef]
  );

  const draw = useCallback(() => {
    const host = hostRef.current;
    const scene = sceneRef.current;
    // Sin la fuente lista, Konva mediría con la de reserva: se queda lo que
    // había hasta que llegue.
    if (!host || !scene || !isFontReady) return;
    const area = { width: host.clientWidth, height: PREVIEW_HEIGHT };
    if (area.width <= 2 * PREVIEW_PADDING) return;

    const { stage, layer } = scene;
    // Sin posición, giro, escala ni volteo propios: solo importa el estilo
    // (y se lee, aunque el texto esté en espejo).
    const { label, text: node } = createTextLabel(
      {
        ...text,
        text: previewText(text.text),
        animation: previewAnimation(text),
        x: 0,
        y: 0,
        rotation: 0,
        scale: 1,
        isFlipped: false,
      },
      maxWidth,
      secondsRef.current === AT_REST
        ? undefined
        : {
            entranceView: {
              seconds: () => secondsRef.current,
              maxPixels: CANVAS_ENTRANCE_PIXELS,
            },
          }
    );
    const { scale, x, y } = previewLayout(
      { width: node.width(), height: node.height() },
      text.fontSize,
      textBleed(text),
      area
    );
    label.position({ x, y });
    layer.destroyChildren();
    releaseFinishedEntrances();
    layer.scale({ x: scale, y: scale });
    layer.add(label);
    scene.letters = node;
    stage.size(area);
    layer.draw();
  }, [hostRef, text, isFontReady, maxWidth]);

  /** Pinta el texto por donde va su entrada. Devuelve si aún no ha terminado. */
  const paintEntrance = useEffectEvent((seconds: number) => {
    const scene = sceneRef.current;
    const isEntering =
      scene?.letters != null && seconds < entranceEndOf(scene.letters);
    secondsRef.current = isEntering ? seconds : AT_REST;
    if (isEntering) {
      scene.layer.draw();
    } else {
      draw();
      releaseUnusedTexts();
    }
    return isEntering;
  });

  const { id, animation } = text;
  const shownRef = useRef({ id, animation });
  // Antes que `drawOnChange`: así el primer dibujo ya es el del segundo 0.
  useLayoutEffect(
    function playOnAnimationChange() {
      const shown = shownRef.current;
      shownRef.current = { id, animation };
      // Al abrir el panel o al elegir otro texto, no.
      if (shown.id !== id || shown.animation === animation) return;
      if (!animation?.isEnabled) return;
      secondsRef.current = 0;
      let startedAt: number | null = null;
      let frame = requestAnimationFrame(function step(now) {
        startedAt ??= now;
        const isEntering = paintEntrance((now - startedAt) / 1000);
        if (isEntering) frame = requestAnimationFrame(step);
      });
      return () => {
        cancelAnimationFrame(frame);
        secondsRef.current = AT_REST;
      };
    },
    [id, animation]
  );

  useLayoutEffect(
    function drawOnChange() {
      draw();
    },
    [draw]
  );

  useResizeObserver(hostRef, draw);
};
