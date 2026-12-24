import type { Shape as KonvaShape } from "konva/lib/Shape";
import { memo, useEffect, useMemo, useRef } from "react";
import { Shape } from "react-konva/lib/ReactKonvaCore";
import { timeDateNodeConfig } from "../elements/nodeConfig";
import { timeMotionKey } from "../elements/timeDate/timeDateMotion";
import type { DateElement, TimeElement } from "../model/types";
import { useEditorStore } from "../store/editorStore";
import { selectAreAnimationsPlaying, selectVideo } from "../store/selectors";
import { currentAnimationTime, onAnimationTick } from "./animationClock";
import { useTimeDateFonts } from "./elementHooks";
import type { useElementHandlers } from "./useElementHandlers";

interface TimeDateNodeProps {
  element: TimeElement | DateElement;
  isInteractive: boolean;
  handlers: ReturnType<typeof useElementHandlers>;
}

/**
 * Un sticker de hora o de fecha en el lienzo. No se ve hasta tener sus
 * fuentes (mide lo que su texto), pero el nodo está desde el principio: el
 * marco de selección se engancha a él al ponerlo. Una hora «Animado» repinta
 * su capa solo cuando cambia lo que se ve (`timeMotionKey`): los dos puntos,
 * dos veces por segundo; el segundero, casi en cada frame. En un video sigue
 * el tiempo del video, como en el MP4 exportado.
 */
export const TimeDateNode = memo(function TimeDateNode({
  element,
  isInteractive,
  handlers,
}: TimeDateNodeProps) {
  const video = useEditorStore(selectVideo);
  const isPlaying = useEditorStore(selectAreAnimationsPlaying);
  const areFontsSettled = useTimeDateFonts(element.whatTask);
  const nodeRef = useRef<KonvaShape>(null);

  // La caja se mide al crear la configuración: quien pone el sticker espera
  // antes a sus fuentes (`ensureTimeDateFonts`), y si no llegan se mide con
  // la de reserva, la misma con que se pinta.
  const config = useMemo(
    () => timeDateNodeConfig(element, () => currentAnimationTime(video)),
    [element, video]
  );

  const animatedTime =
    element.whatTask === "time" && element.isAnimated ? element : null;

  useEffect(() => {
    if (!animatedTime || !isPlaying) return;
    let paintedKey: number | null = null;
    return onAnimationTick(video, (seconds) => {
      const key = timeMotionKey(animatedTime, seconds);
      if (key === paintedKey) return;
      paintedKey = key;
      nodeRef.current?.getLayer()?.batchDraw();
    });
  }, [animatedTime, isPlaying, video]);

  return (
    <Shape
      ref={nodeRef}
      {...config}
      visible={areFontsSettled}
      draggable={isInteractive}
      {...handlers.forElement(element)}
    />
  );
});
