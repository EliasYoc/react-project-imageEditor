import type { Shape as KonvaShape } from "konva/lib/Shape";
import type { Image as KonvaImageNode } from "konva/lib/shapes/Image";
import { useEffect, useReducer, useRef, useState, type RefObject } from "react";
import { ensureFont, isFontReady } from "../elements/fontLoader";
import type { FontId } from "../elements/fonts";
import {
  getLoadedImageAnimation,
  loadImageAnimation,
} from "../elements/imageAnimations";
import { getLoadedImage, loadImage } from "../elements/imageCache";
import {
  getFrameDraft,
  getFramePhoto,
  loadFramePhoto,
} from "../elements/photoFrame/framePhotos";
import {
  arePhotoFrameFontsReady,
  ensurePhotoFrameFonts,
} from "../elements/photoFrame/photoFrameFonts";
import { releaseUnusedTexts } from "../elements/filteredText";
import {
  entranceEndOf,
  releaseFinishedEntrances,
} from "../elements/textAnimation/enteringText";
import { maxTextWidth } from "../elements/textWidth";
import {
  areWeatherFontsReady,
  ensureWeatherFonts,
} from "../elements/weather/weatherFonts";
import {
  areTimeDateFontsReady,
  ensureTimeDateFonts,
} from "../elements/timeDate/timeDateFonts";
import { textFilterFrame } from "../engine/textFilters/textFilterTraits";
import type {
  DateElement,
  ImageElement,
  PhotoCrop,
  PhotoFrameDesign,
  TextFilterId,
  TimeElement,
} from "../model/types";
import { useEditorStore } from "../store/editorStore";
import { selectAreAnimationsPlaying, selectVideo } from "../store/selectors";
import { onAnimationTick, onPageClockPause } from "./animationClock";
import {
  stopTextEntrance,
  textEntranceSeconds,
  useIsTextEntering,
} from "./textEntranceClock";

/**
 * Ancho máximo de un texto en el documento abierto (`maxTextWidth`). Solo
 * vuelve a renderizar si cambia el ancho del lienzo.
 */
export const useMaxTextWidth = () =>
  useEditorStore((state) => maxTextWidth(state.canvasSize));

/** Fuerza un render cuando termina algo asíncrono (carga de fuente o imagen). */
const useForceRender = () => useReducer((count: number) => count + 1, 0)[1];

/**
 * La fuente ya se puede usar para medir. Si no, la descarga y vuelve a
 * renderizar al terminar: el nodo de Konva se crea de nuevo y mide bien.
 */
export const useFontReady = (fontId: FontId, weight: number) => {
  const forceRender = useForceRender();
  useEffect(() => {
    if (isFontReady(fontId, weight)) return;
    let isActive = true;
    ensureFont(fontId, weight).then((ready) => {
      if (isActive && ready) forceRender();
    });
    return () => {
      isActive = false;
    };
  }, [fontId, weight, forceRender]);
  return isFontReady(fontId, weight);
};

/**
 * Las fuentes del clima ya se intentaron cargar. Si fallan (sin conexión),
 * el sticker sale igual, con la fuente de reserva.
 */
export const useWeatherFonts = () => {
  const [isSettled, setIsSettled] = useState(areWeatherFontsReady);
  useEffect(() => {
    if (isSettled) return;
    let isActive = true;
    ensureWeatherFonts().then(() => {
      if (isActive) setIsSettled(true);
    });
    return () => {
      isActive = false;
    };
  }, [isSettled]);
  return isSettled;
};

/**
 * Las fuentes de los stickers de `task` (hora o fecha) ya se intentaron
 * cargar. Si fallan (sin conexión), el sticker sale igual, con la de reserva.
 */
export const useTimeDateFonts = (
  task: (TimeElement | DateElement)["whatTask"]
) => {
  // El tipo de un sticker no cambia: basta con mirarlo al empezar.
  const [isSettled, setIsSettled] = useState(() => areTimeDateFontsReady(task));
  useEffect(() => {
    if (isSettled) return;
    let isActive = true;
    ensureTimeDateFonts(task).then(() => {
      if (isActive) setIsSettled(true);
    });
    return () => {
      isActive = false;
    };
  }, [isSettled, task]);
  return isSettled;
};

/**
 * Las fuentes del marco `design` ya se intentaron cargar. Si fallan (sin
 * conexión), sale igual, con la de reserva.
 */
export const usePhotoFrameFonts = (design: PhotoFrameDesign) => {
  const [settledDesign, setSettledDesign] = useState<PhotoFrameDesign | null>(
    null
  );
  const isSettled = settledDesign === design || arePhotoFrameFontsReady(design);
  useEffect(() => {
    if (isSettled) return;
    let isActive = true;
    void ensurePhotoFrameFonts(design).then(() => {
      if (isActive) setSettledDesign(design);
    });
    return () => {
      isActive = false;
    };
  }, [isSettled, design]);
  return isSettled;
};

/** Sin mover la foto de un marco este rato (en ms), se recorta la original. */
const CROP_SETTLE_MS = 150;

/**
 * La foto de un marco, recortada. Con otro recorte sigue la anterior hasta
 * que está la nueva, para que no parpadee; si se está moviendo en su panel, se
 * ve la copia pequeña. null: aún no hay ninguna.
 */
export const useFramePhoto = (src: string, crop: PhotoCrop) => {
  const [latest, setLatest] = useState(() => getFramePhoto(src, crop));
  const shownSrcRef = useRef<string | null>(null);
  useEffect(() => {
    let isActive = true;
    const load = () =>
      loadFramePhoto(src, crop)
        .then((photo) => {
          if (!isActive) return;
          shownSrcRef.current = src;
          setLatest(photo);
        })
        .catch((error) => console.error(error));
    // Otro recorte de la misma foto: puede haber más enseguida (un arrastre).
    const isMoving =
      shownSrcRef.current === src && getFramePhoto(src, crop) === null;
    const timer = setTimeout(load, isMoving ? CROP_SETTLE_MS : 0);
    return () => {
      isActive = false;
      clearTimeout(timer);
    };
  }, [src, crop]);
  return getFramePhoto(src, crop) ?? getFrameDraft(src, crop) ?? latest;
};

/** La imagen cargada (null mientras carga, o sin `src`: un sticker no lo es). */
export const useLoadedImage = (src: string | null) => {
  const forceRender = useForceRender();
  useEffect(() => {
    if (!src || getLoadedImage(src)) return;
    let isActive = true;
    loadImage(src)
      .then(() => {
        if (isActive) forceRender();
      })
      .catch((error) => console.error(error));
    return () => {
      isActive = false;
    };
  }, [src, forceRender]);
  return src ? getLoadedImage(src) : null;
};

/** La animación ya abierta (null mientras se abre, si falla o si no se mueve). */
const useOpenedAnimation = ({ src, animation }: ImageElement) => {
  const forceRender = useForceRender();
  useEffect(() => {
    if (animation === "none" || getLoadedImageAnimation(src)) return;
    let isActive = true;
    loadImageAnimation(src, animation)
      .then(() => {
        if (isActive) forceRender();
      })
      .catch((error) => console.error(error));
    return () => {
      isActive = false;
    };
  }, [src, animation, forceRender]);
  return animation === "none" ? null : getLoadedImageAnimation(src);
};

/**
 * Anima un GIF o un sticker del lienzo: sigue el reloj de la animación y
 * repinta la capa del nodo cuando cambia de fotograma. Con el editor oculto
 * (en el inicio) o mientras se exporta un video, se para: no gasta lo que
 * necesita la exportación.
 *
 * `resolution` es el lado mayor con el que se pinta un sticker
 * (`stickerResolution`, por escalones para no repintarlo en cada paso del
 * zoom).
 *
 * Devuelve el canvas con el fotograma actual, o null mientras se abre (o si
 * no se pudo): entonces un GIF se muestra quieto y un sticker no se ve.
 */
export const useImageAnimation = (
  element: ImageElement,
  nodeRef: RefObject<KonvaImageNode | null>,
  resolution: number
) => {
  const animation = useOpenedAnimation(element);
  const video = useEditorStore(selectVideo);
  const isPlaying = useEditorStore(selectAreAnimationsPlaying);

  useEffect(() => {
    if (!animation) return;
    return animation.onFrame(() => nodeRef.current?.getLayer()?.batchDraw());
  }, [animation, nodeRef]);

  useEffect(() => animation?.showAtSize(resolution), [animation, resolution]);

  useEffect(() => {
    if (!animation || !isPlaying) return;
    return onAnimationTick(video, animation.showFrameAt);
  }, [animation, isPlaying, video]);

  return animation?.canvas ?? null;
};

/**
 * Mueve el filtro de un texto del lienzo: repinta su capa cuando le toca otro
 * fotograma. Como los GIFs, se para con el editor oculto, mientras se exporta
 * un video y mientras el texto no se ve (se está escribiendo).
 */
export const useTextFilterMotion = (
  filter: TextFilterId | null,
  nodeRef: RefObject<KonvaShape | null>,
  isShown: boolean
) => {
  const video = useEditorStore(selectVideo);
  const isPlaying = useEditorStore(selectAreAnimationsPlaying);

  useEffect(
    function repaintOnNewFrame() {
      if (!filter || !isPlaying || !isShown) return;
      let paintedFrame: number | null = null;
      return onAnimationTick(video, (seconds) => {
        const frame = textFilterFrame(filter, seconds);
        if (frame === paintedFrame) return;
        paintedFrame = frame;
        nodeRef.current?.getLayer()?.batchDraw();
      });
    },
    [filter, isPlaying, isShown, nodeRef, video]
  );

  const hasFilter = filter !== null;
  useEffect(
    function releaseWithoutFilter() {
      if (hasFilter) return releaseUnusedTexts;
    },
    [hasFilter]
  );
};

/**
 * Si el texto está entrando con su animación (ver `textEntranceClock`).
 * Mientras tanto repinta su capa en cada frame. Termina cuando todo está
 * quieto, o antes si las animaciones se pausan: al apretar el lienzo, el texto
 * aparece entero y se puede mover.
 */
export const useTextEntrance = (
  textId: string,
  nodeRef: RefObject<KonvaShape | null>,
  canEnter: boolean
) => {
  const isEntering = useIsTextEntering(textId) && canEnter;

  useEffect(
    function repaintWhileEntering() {
      if (!isEntering) return;
      const stop = () => stopTextEntrance(textId);
      const stopTicking = onAnimationTick(null, () => {
        const node = nodeRef.current;
        if (!node) return;
        const seconds = textEntranceSeconds();
        if (seconds !== null && seconds >= entranceEndOf(node)) stop();
        else node.getLayer()?.batchDraw();
      });
      const stopWatchingPause = onPageClockPause(stop);
      return () => {
        stopTicking();
        stopWatchingPause();
        stop();
        releaseFinishedEntrances();
      };
    },
    [isEntering, textId, nodeRef]
  );

  return isEntering;
};
