import type { Shape as KonvaShape } from "konva/lib/Shape";
import { memo, useEffect, useMemo, useReducer, useRef, useState } from "react";
import { Shape } from "react-konva/lib/ReactKonvaCore";
import {
  areMusicCardFontsReady,
  ensureMusicCardFonts,
  getLoadedMusicCardCover,
  loadMusicCardCover,
} from "../elements/musicCard/musicCardAssets";
import { isMovingMusicCardStyle } from "../elements/musicCard/musicCardSizes";
import { musicCardNodeConfig } from "../elements/nodeConfig";
import type { MusicCardElement } from "../model/types";
import { useEditorStore } from "../store/editorStore";
import {
  selectAreAnimationsPlaying,
  selectAudio,
  selectVideo,
  selectVideoClip,
} from "../store/selectors";
import { onAnimationTick } from "./animationClock";
import { musicCardSeconds, musicCardTrack } from "./musicCardClock";
import type { useElementHandlers } from "./useElementHandlers";

/**
 * Las fuentes de la tarjeta ya se intentaron cargar. Si una falla (sin
 * conexión), la tarjeta sale igual, con la fuente de reserva.
 */
const useMusicCardFonts = () => {
  const [isSettled, setIsSettled] = useState(areMusicCardFontsReady);
  useEffect(() => {
    if (isSettled) return;
    let isActive = true;
    ensureMusicCardFonts().then(() => {
      if (isActive) setIsSettled(true);
    });
    return () => {
      isActive = false;
    };
  }, [isSettled]);
  return isSettled;
};

/**
 * La carátula del audio lista para pintar; `isReady` es false mientras se
 * prepara. Si ya se preparó (al ponerla, o antes), está desde el primer render.
 */
const useMusicCardCover = (blob: Blob | null) => {
  const forceRender = useReducer((count: number) => count + 1, 0)[1];
  useEffect(() => {
    if (!blob || getLoadedMusicCardCover(blob) !== undefined) return;
    let isActive = true;
    loadMusicCardCover(blob).then(() => {
      if (isActive) forceRender();
    });
    return () => {
      isActive = false;
    };
  }, [blob, forceRender]);
  if (!blob) return { isReady: true, cover: null };
  const cover = getLoadedMusicCardCover(blob);
  return cover === undefined
    ? { isReady: false, cover: null }
    : { isReady: true, cover };
};

interface MusicCardNodeProps {
  element: MusicCardElement;
  isInteractive: boolean;
  handlers: ReturnType<typeof useElementHandlers>;
}

/**
 * La tarjeta de la canción en el lienzo. No se ve hasta tener la carátula y
 * las fuentes (así no cambia de golpe), pero el nodo está desde el principio:
 * el marco de selección se engancha a él al ponerla. Si se mueve, repinta su
 * capa en cada frame, al segundo de lo que suena o del reloj de las
 * animaciones (en un video, el suyo).
 */
export const MusicCardNode = memo(function MusicCardNode({
  element,
  isInteractive,
  handlers,
}: MusicCardNodeProps) {
  const audio = useEditorStore(selectAudio);
  const video = useEditorStore(selectVideo);
  const clip = useEditorStore(selectVideoClip);
  const isPlaying = useEditorStore(selectAreAnimationsPlaying);
  const areFontsSettled = useMusicCardFonts();
  const { isReady, cover } = useMusicCardCover(audio?.cover ?? null);
  const nodeRef = useRef<KonvaShape>(null);
  // Si el último dibujo cambia con el tiempo: lo sabe al pintarse (un texto
  // que no cabe se desliza, también en la Polaroid).
  const [isAnimated, setIsAnimated] = useState(() =>
    isMovingMusicCardStyle(element.style)
  );

  const track = useMemo(
    () => audio && musicCardTrack(audio, clip),
    [audio, clip]
  );
  const config = useMemo(
    () =>
      track &&
      musicCardNodeConfig(element, {
        audio: track.audio,
        cover,
        seconds: () => musicCardSeconds(track, video),
        onDrawn: setIsAnimated,
      }),
    [element, track, video, cover]
  );

  useEffect(() => {
    if (!isAnimated || !isPlaying) return;
    return onAnimationTick(video, () =>
      nodeRef.current?.getLayer()?.batchDraw()
    );
  }, [isAnimated, isPlaying, video]);

  if (!config) return null;
  return (
    <Shape
      ref={nodeRef}
      {...config}
      visible={isReady && areFontsSettled}
      draggable={isInteractive}
      {...handlers.forElement(element)}
    />
  );
});
