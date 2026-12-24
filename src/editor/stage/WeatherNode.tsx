import type { Shape as KonvaShape } from "konva/lib/Shape";
import { memo, useEffect, useMemo, useRef } from "react";
import { Shape } from "react-konva/lib/ReactKonvaCore";
import { weatherNodeConfig } from "../elements/nodeConfig";
import type { WeatherElement } from "../model/types";
import { useEditorStore } from "../store/editorStore";
import { selectAreAnimationsPlaying, selectVideo } from "../store/selectors";
import { currentAnimationTime, onAnimationTick } from "./animationClock";
import { useWeatherFonts } from "./elementHooks";
import type { useElementHandlers } from "./useElementHandlers";

/**
 * El lado máximo de la escena en el lienzo, en píxeles: más no se nota en
 * pantalla y cuesta más pintarla en cada frame.
 */
const CANVAS_SCENE_SIDE = 1024;

interface WeatherNodeProps {
  element: WeatherElement;
  isInteractive: boolean;
  handlers: ReturnType<typeof useElementHandlers>;
}

/**
 * El sticker de clima en el lienzo. No se ve hasta tener sus fuentes (así la
 * temperatura no cambia de golpe), pero el nodo está desde el principio: el
 * marco de selección se engancha a él al ponerlo. Si es «Animado», repinta su
 * capa cuando cambia el tiempo de las animaciones: en un video, el del video,
 * como en el MP4 exportado.
 */
export const WeatherNode = memo(function WeatherNode({
  element,
  isInteractive,
  handlers,
}: WeatherNodeProps) {
  const video = useEditorStore(selectVideo);
  const isPlaying = useEditorStore(selectAreAnimationsPlaying);
  const areFontsSettled = useWeatherFonts();
  const nodeRef = useRef<KonvaShape>(null);

  const config = useMemo(
    () =>
      weatherNodeConfig(element, {
        seconds: () => currentAnimationTime(video),
        maxSceneSide: CANVAS_SCENE_SIDE,
      }),
    [element, video]
  );

  useEffect(() => {
    if (!element.isAnimated || !isPlaying) return;
    // Solo repinta si el tiempo cambió: con un panel abierto el reloj está
    // en pausa, y el sticker se queda quieto sin pintar la escena otra vez
    // en cada frame.
    let paintedSeconds: number | null = null;
    return onAnimationTick(video, (seconds) => {
      if (seconds === paintedSeconds) return;
      paintedSeconds = seconds;
      nodeRef.current?.getLayer()?.batchDraw();
    });
  }, [element.isAnimated, isPlaying, video]);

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
