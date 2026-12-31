import { Layer } from "konva/lib/Layer";
import { Shape } from "konva/lib/Shape";
import { Image as KonvaImage } from "konva/lib/shapes/Image";
import type { Label } from "konva/lib/shapes/Label";
import { Stage } from "konva/lib/Stage";
import {
  canAnimateImages,
  openAnimationReader,
  type AnimationReader,
} from "../../../editor/elements/animatedImage";
import type { BlurBackdrop } from "../../../editor/elements/blurBackdrop";
import {
  EXPORT_FILTER_PIXELS,
  releaseUnusedTexts,
} from "../../../editor/elements/filteredText";
import {
  EXPORT_ENTRANCE_PIXELS,
  releaseFinishedEntrances,
  type TextEntranceView,
} from "../../../editor/elements/textAnimation/enteringText";
import { textEntranceEnd } from "../../../editor/elements/textAnimation/entranceEnd";
import { ensureFont } from "../../../editor/elements/fontLoader";
import { gooeyDrawItems } from "../../../editor/elements/gooeyGroups";
import { createGooeyShape } from "../../../editor/elements/gooeyShape";
import { loadImage } from "../../../editor/elements/imageCache";
import {
  ensureMusicCardFonts,
  loadMusicCardCover,
} from "../../../editor/elements/musicCard/musicCardAssets";
import {
  imageNodeConfig,
  musicCardNodeConfig,
  notificationNodeConfig,
  photoFrameNodeConfig,
  setNotificationSeconds,
  timeDateNodeConfig,
  weatherNodeConfig,
} from "../../../editor/elements/nodeConfig";
import {
  ensureNotificationFonts,
  notificationLayout,
} from "../../../editor/elements/notification/notificationPaint";
import type { NotificationView } from "../../../editor/elements/notification/notificationTimeline";
import { PHOTO_FRAME_PAINTERS } from "../../../editor/elements/photoFrame/drawPhotoFrame";
import { cropOriginalPhoto } from "../../../editor/elements/photoFrame/framePhotos";
import { ensurePhotoFrameFonts } from "../../../editor/elements/photoFrame/photoFrameFonts";
import { createTextLabel } from "../../../editor/elements/textShape";
import { maxTextWidth } from "../../../editor/elements/textWidth";
import { ensureTimeDateFonts } from "../../../editor/elements/timeDate/timeDateFonts";
import { ensureWeatherFonts } from "../../../editor/elements/weather/weatherFonts";
import {
  hasBlurredBox,
  isDateElement,
  isMusicCardElement,
  isNotificationElement,
  isPhotoFrameElement,
  isTimeElement,
  isWeatherElement,
  textAnimationOf,
  type AudioClip,
  type EditorElement,
  type ImageElement,
  type NotificationElement,
  type PhotoFrameElement,
  type Size,
  type TextElement,
} from "../../../editor/model/types";

/**
 * La notificación que se ve en cada `seekTo(seconds)`, y en qué segundo de su
 * animación (null: ninguna).
 */
export type NotificationViewAt = (seconds: number) => NotificationView | null;

/** El audio que muestra la tarjeta de la canción, y su tiempo al exportar. */
export interface MusicCardExport {
  audio: AudioClip;
  /** El segundo del trozo que muestra la tarjeta en `seekTo(seconds)`. */
  secondsAt: (seconds: number) => number;
}

export interface ElementsRenderer {
  /**
   * Hay algún GIF, sticker, tarjeta de la canción o filtro de texto que se
   * mueve, texto que entra, notificación o clima «Animado»: lo que se pinta
   * cambia con el tiempo.
   */
  isAnimated: boolean;
  /**
   * Prepara los elementos como se ven en el segundo `seconds`, que solo va hacia
   * delante.
   */
  seekTo: (seconds: number) => Promise<void>;
  /**
   * Pinta los elementos en el segundo del último `seekTo`. Devuelve SIEMPRE
   * el mismo canvas: la siguiente llamada lo vuelve a pintar.
   */
  draw: () => HTMLCanvasElement;
  /** Suelta la escena de Konva, los GIFs y los stickers. */
  dispose: () => void;
}

/**
 * Lado mayor, en píxeles, con el que se pinta un sticker (o la escena del
 * clima) al exportar: como mucho este, aunque salga más grande (pintarlo
 * cuesta según sus píxeles).
 */
const MAX_STICKER_SIDE = 2048;

/**
 * Lado con el que se exporta cada sticker (por archivo): el de su copia más
 * grande en el archivo de salida, para que salga nítido (es vectorial).
 */
const stickerSides = (images: readonly ImageElement[], outputScale: number) => {
  const sides = new Map<string, number>();
  for (const { animation, src, width, height, scale } of images) {
    if (animation !== "lottie") continue;
    const side = Math.max(width, height) * scale * outputScale;
    sides.set(
      src,
      Math.min(MAX_STICKER_SIDE, Math.max(sides.get(src) ?? 0, side))
    );
  }
  return sides;
};

/**
 * La imagen de cada elemento de imagen: la de `imageCache` o, si se mueve
 * (un GIF que se puede animar o un sticker), el canvas de su lector, que
 * pinta el fotograma de cada momento. Los elementos con el mismo archivo
 * comparten lector.
 *
 * Si un GIF no se puede abrir, sale quieto, como se ve en el lienzo; un
 * sticker que no se puede abrir no sale (tampoco se ve en el lienzo).
 */
const loadImages = async (
  images: readonly ImageElement[],
  outputScale: number
) => {
  const sides = stickerSides(images, outputScale);
  const readers = new Map<string, Promise<AnimationReader | null>>();
  const openReader = ({ src, animation }: ImageElement) => {
    let reader = readers.get(src);
    if (!reader) {
      const opening =
        animation === "lottie"
          ? import("../../../editor/elements/lottieSticker").then((module) =>
              module.openLottieReader(src, sides.get(src) ?? 0)
            )
          : openAnimationReader(src);
      reader = opening.catch((error: unknown) => {
        console.error(error);
        return null;
      });
      readers.set(src, reader);
    }
    return reader;
  };

  const sources = new Map<string, CanvasImageSource>();
  await Promise.all(
    images.map(async (element) => {
      const isMoving =
        element.animation === "lottie" ||
        (element.animation === "frames" && canAnimateImages());
      const reader = isMoving ? await openReader(element) : null;
      if (reader) sources.set(element.id, reader.canvas);
      else if (element.animation !== "lottie") {
        sources.set(element.id, await loadImage(element.src));
      }
    })
  );
  const animations = (await Promise.all(readers.values())).filter(
    (reader) => reader !== null
  );
  return { sources, animations };
};

/**
 * La foto de cada marco, recortada de la original con los píxeles que ocupa en
 * el archivo de salida: una grande sale más nítida que en el lienzo.
 */
const loadFramePhotos = async (
  frames: readonly PhotoFrameElement[],
  outputScale: number
) =>
  new Map(
    await Promise.all(
      frames.map(async ({ id, src, crop, design, scale }) => {
        const { photoSide } = PHOTO_FRAME_PAINTERS[design];
        const [photo] = await Promise.all([
          cropOriginalPhoto(src, crop, photoSide * scale * outputScale),
          ensurePhotoFrameFonts(design),
        ]);
        return [id, photo] as const;
      })
    )
  );

/** Un texto que entra: su nodo mientras llega y el de después. */
interface TextEntrance {
  entering: Label;
  still: Label;
  /** Cuándo está entero, en segundos. */
  end: number;
}

/**
 * Prepara los textos e imágenes para pintarlos en una escena de Konva
 * aparte, fuera de pantalla, del tamaño del documento y a la resolución de
 * salida.
 *
 * Los nodos se crean con la misma configuración que en el lienzo, así que la
 * imagen exportada es lo que se veía: el texto sale vectorial y nítido (antes
 * se rasterizaba el DOM con html2canvas) y no depende del zoom, de la
 * selección ni del marco de transformación.
 *
 * La escena se crea una vez. Con GIFs, cada `seekTo` solo cambia el
 * fotograma de cada uno, y `draw` vuelve a pintar la capa en su propio canvas
 * (sin crear otro en cada fotograma de un video). La tarjeta de la canción se
 * pinta en cada `draw` con su segundo (`musicCard.secondsAt`); de las
 * notificaciones, solo la que toca, en su segundo (`notificationViewAt`);
 * y el clima, la hora, los filtros y las animaciones de los textos, en el
 * segundo de `seekTo` (en un video, el del video, como en el lienzo).
 *
 * `blurBackdrop` es lo que desenfocan las cajas con «Fondo desenfocado»:
 * tiene que estar al día antes de cada `draw`. Con `areTextsStill`, los textos
 * salen enteros, y sus filtros, quietos en su mejor momento.
 */
export const createElementsRenderer = async (
  elements: readonly EditorElement[],
  docSize: Size,
  output: Size,
  musicCard: MusicCardExport | null,
  notificationViewAt: NotificationViewAt,
  blurBackdrop: BlurBackdrop,
  areTextsStill: boolean
): Promise<ElementsRenderer> => {
  const ordered = [...elements].sort((a, b) => a.zIndex - b.zIndex);
  /** Píxeles de salida por píxel del documento. */
  const outputScale = output.width / docSize.width;

  // Fuentes e imágenes listas antes de crear los nodos (Konva mide al crear).
  const images = ordered.filter(
    (element): element is ImageElement => element.whatTask === "image"
  );
  // Sin audio, la tarjeta no tiene qué mostrar (no debería pasar: se van
  // juntos).
  const card = musicCard && ordered.find(isMusicCardElement);
  const hasNotifications = ordered.some(isNotificationElement);
  const weather = ordered.find(isWeatherElement);
  const times = ordered.filter(isTimeElement);
  const hasDates = ordered.some(isDateElement);
  const [{ sources, animations }, framePhotos, , cardCover] = await Promise.all(
    [
      loadImages(images, outputScale),
      loadFramePhotos(ordered.filter(isPhotoFrameElement), outputScale),
      Promise.all(
        ordered.map((element) =>
          element.whatTask === "text"
            ? ensureFont(element.fontId, element.fontWeight)
            : null
        )
      ),
      card && musicCard.audio.cover
        ? loadMusicCardCover(musicCard.audio.cover)
        : null,
      card && ensureMusicCardFonts(),
      // Se miden con su fuente: hay que esperarla antes de crear los nodos.
      hasNotifications && ensureNotificationFonts(),
      weather && ensureWeatherFonts(),
      // Sus cajas se miden con el texto, al crear el nodo.
      times.length > 0 && ensureTimeDateFonts("time"),
      hasDates && ensureTimeDateFonts("date"),
    ]
  );

  const stage = new Stage({
    container: document.createElement("div"),
    width: docSize.width,
    height: docSize.height,
  });
  // Sin eventos: así no se pinta también su canvas de detección.
  const layer = new Layer({ listening: false });
  stage.add(layer);
  // La capa se pinta directamente a la resolución de salida.
  layer.getCanvas().setPixelRatio(outputScale);

  /** El segundo del trozo que muestra la tarjeta, y si cambia con el tiempo. */
  let cardSeconds = 0;
  let isCardAnimated = false;
  /** El segundo que pintan el clima, la hora y los filtros de los textos. */
  let stickerSeconds = 0;
  /** El nodo de cada notificación: en cada `seekTo` solo se ve una. */
  const notificationNodes = new Map<string, Shape>();
  const addNotification = (element: NotificationElement) => {
    const node = new Shape(
      notificationNodeConfig(element, notificationLayout(element))
    );
    notificationNodes.set(element.id, node);
    layer.add(node);
  };
  const showNotificationAt = (seconds: number) => {
    if (notificationNodes.size === 0) return;
    const view = notificationViewAt(seconds);
    for (const [id, node] of notificationNodes) {
      const isShown = view?.id === id;
      node.visible(isShown);
      if (view && isShown) setNotificationSeconds(node, view.seconds);
    }
  };

  /** Los textos que aún están entrando. */
  let entrances: TextEntrance[] = [];
  const animatedTextCount = ordered.filter(
    (element) => element.whatTask === "text" && textAnimationOf(element)
  ).length;
  const addText = (element: TextElement, isBackgroundShared: boolean) => {
    const addLabel = (entranceView?: TextEntranceView) => {
      const { label } = createTextLabel(element, maxTextWidth(docSize), {
        isBackgroundShared,
        backdrop: blurBackdrop,
        filterView: {
          seconds: () => (areTextsStill ? null : stickerSeconds),
          maxPixels: EXPORT_FILTER_PIXELS,
        },
        entranceView,
      });
      layer.add(label);
      return label;
    };
    const still = addLabel();
    const end = areTextsStill ? 0 : textEntranceEnd(element, docSize);
    if (end === 0) return;
    const entering = addLabel({
      seconds: () => stickerSeconds,
      maxPixels: EXPORT_ENTRANCE_PIXELS / animatedTextCount,
      isSharp: true,
    });
    still.visible(false);
    entrances.push({ entering, still, end });
  };
  /** Los que ya entraron pasan a su dibujo de siempre, y se suelta lo demás. */
  const endEntrancesAt = (seconds: number) => {
    const finished = entrances.filter(({ end }) => seconds >= end);
    if (finished.length === 0) return;
    for (const { entering, still } of finished) {
      entering.destroy();
      still.visible(true);
    }
    entrances = entrances.filter(({ end }) => seconds < end);
    releaseFinishedEntrances();
    releaseUnusedTexts();
  };
  // Como en el lienzo: un texto con «Fondo líquido» lleva antes la forma que
  // pinta su caja, fundida con las de su grupo.
  for (const item of gooeyDrawItems(ordered)) {
    if (item.kind === "gooeyText") {
      layer.add(createGooeyShape(item.group, item.text));
      addText(item.text, true);
      continue;
    }
    const { element } = item;
    if (element.whatTask === "text") {
      addText(element, false);
    } else if (element.whatTask === "musicCard") {
      if (card && musicCard) {
        layer.add(
          new Shape(
            musicCardNodeConfig(card, {
              audio: musicCard.audio,
              cover: cardCover,
              seconds: () => cardSeconds,
              onDrawn: (isAnimated) => {
                isCardAnimated = isAnimated;
              },
            })
          )
        );
      }
    } else if (element.whatTask === "notification") {
      addNotification(element);
    } else if (element.whatTask === "weather") {
      layer.add(
        new Shape(
          weatherNodeConfig(element, {
            seconds: () => stickerSeconds,
            maxSceneSide: MAX_STICKER_SIDE,
          })
        )
      );
    } else if (element.whatTask === "time" || element.whatTask === "date") {
      layer.add(new Shape(timeDateNodeConfig(element, () => stickerSeconds)));
    } else if (element.whatTask === "photoFrame") {
      const photo = framePhotos.get(element.id) ?? null;
      layer.add(new Shape(photoFrameNodeConfig(element, photo)));
    } else if (element.whatTask === "image") {
      const image = sources.get(element.id);
      if (image)
        layer.add(new KonvaImage({ ...imageNodeConfig(element), image }));
    }
  }

  /** El segundo del `seekTo` anterior: con él se adivina el siguiente. */
  let previousSeconds: number | null = null;
  /**
   * Al exportar un video, los fotogramas van a paso fijo. Mientras se compone
   * y se codifica este, los stickers ya pintan el siguiente en su worker. Si
   * no se acierta, ese fotograma se tira y se pide el bueno.
   */
  const prefetchNextFrame = (seconds: number) => {
    if (previousSeconds !== null && seconds > previousSeconds) {
      const nextSeconds = seconds + (seconds - previousSeconds);
      for (const gif of animations) gif.prefetchFrameAt(nextSeconds);
    }
    previousSeconds = seconds;
  };

  // Si la tarjeta se mueve se sabe al pintarla (un título que no cabe se
  // desliza, también en la Polaroid): se pinta una vez para saberlo.
  if (card) {
    showNotificationAt(0);
    layer.draw();
  }

  /** Algo se mueve durante todo el video, no solo unos textos al entrar. */
  const isAlwaysMoving =
    animations.length > 0 ||
    isCardAnimated ||
    notificationNodes.size > 0 ||
    (weather?.isAnimated ?? false) ||
    times.some((time) => time.isAnimated) ||
    (!areTextsStill &&
      ordered.some(
        (element) => element.whatTask === "text" && Boolean(element.filter)
      ));
  const canStayStill = !isAlwaysMoving && !hasBlurredBox(ordered);
  /** Lo que está pintado ya no va a cambiar: en un video largo, ahorra tiempo. */
  let isFinalDrawn = false;

  return {
    isAnimated: isAlwaysMoving || entrances.length > 0,
    seekTo: async (seconds) => {
      await Promise.all(animations.map((gif) => gif.drawFrameAt(seconds)));
      prefetchNextFrame(seconds);
      if (musicCard) cardSeconds = musicCard.secondsAt(seconds);
      showNotificationAt(seconds);
      endEntrancesAt(seconds);
      stickerSeconds = seconds;
    },
    draw: () => {
      if (!isFinalDrawn) layer.draw();
      isFinalDrawn = canStayStill && entrances.length === 0;
      return layer.getNativeCanvasElement();
    },
    dispose: () => {
      stage.destroy();
      releaseFinishedEntrances();
      releaseUnusedTexts();
      for (const gif of animations) gif.close();
    },
  };
};
