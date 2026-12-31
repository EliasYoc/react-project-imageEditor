import type { Context } from "konva/lib/Context";
import type { Shape } from "konva/lib/Shape";
import type { ToastLayout } from "../../lib/canvasToast/toastLayout";
import { paintToast } from "../../lib/canvasToast/paintToast";
import { toastFrameAt } from "../../lib/canvasToast/toastFrames";
import { toastTiming } from "../../lib/canvasToast/toastTiming";
import { drawTextLineBackground } from "../../lib/textLineBackground/drawTextLineBackground";
import { canPaintTextFilters } from "../engine/textFilters/textFilterWebGl";
import { rgbaToCss } from "../model/color";
import {
  textAnimationOf,
  type AudioClip,
  type DateElement,
  type MusicCardElement,
  type NotificationElement,
  type PhotoFrameElement,
  type TextStyle,
  type TimeElement,
  type WeatherElement,
} from "../model/types";
import type { BlurBackdrop } from "./blurBackdrop";
import { drawBlurredBackground } from "./blurredBackground";
import {
  paintedBoxColor,
  paintedStrokeColor,
  paintedTextColor,
} from "./boxTextColor";
import { drawTextKeepingEmojis } from "./emojiFill";
import {
  CANVAS_FILTER_PIXELS,
  filteredTextConfig,
  type TextFilterView,
} from "./filteredText";
import type { SceneFunc } from "./konvaText";
import { letterSpacingPx, withLetterSpacing } from "./letterSpacing";
import { getFont } from "./fonts";
import type { CardCover } from "./musicCard/cardDrawing";
import { drawMusicCard } from "./musicCard/drawMusicCard";
import { MUSIC_CARD_SIZES } from "./musicCard/musicCardSizes";
import {
  NOTIFICATION_FONT_FAMILY,
  notificationColors,
} from "./notification/notificationPaint";
import { opensUpward } from "./notification/notificationPlacement";
import {
  drawPhotoFrame,
  photoFrameBox,
  shownFrameDate,
} from "./photoFrame/drawPhotoFrame";
import { FRAME_BLEED } from "./photoFrame/frameCanvas";
import {
  drawEnteringText,
  enteringTextConfig,
  growingRows,
  type TextEntranceView,
} from "./textAnimation/enteringText";
import { TEXT_ANIMATION_TRAITS } from "./textAnimation/textAnimationTraits";
import { drawTimeDate, timeDateBox } from "./timeDate/drawTimeDate";
import { forgetRaster, paintWithRaster } from "./timeDate/stickerRaster";
import { drawWeather } from "./weather/drawWeather";
import { WEATHER_SIZE } from "./weather/weatherDefaults";

/** Margen interior del texto sin caja, respecto a su tamaño (área para tocarlo). */
const TEXT_PADDING_RATIO = 0.15;

/** Posición y transformación de un elemento, en píxeles del documento. */
export interface ElementTransform {
  id: string;
  x: number;
  y: number;
  /** Giro en grados. */
  rotation: number;
  /** Escala uniforme. */
  scale: number;
}

/** Cómo se pinta un elemento, además de dónde. */
interface ElementDrawing {
  /** Volteado en horizontal (en espejo). */
  isFlipped: boolean;
}

export interface TextNodeInput
  extends ElementTransform, ElementDrawing, TextStyle {
  text: string;
  /** Ancho de ajuste en píxeles del documento; null = ancho automático. */
  width: number | null;
}

export interface ImageNodeInput extends ElementTransform, ElementDrawing {
  width: number;
  height: number;
}

const transformConfig = ({ id, x, y, rotation, scale }: ElementTransform) => ({
  id,
  x,
  y,
  rotation,
  scaleX: scale,
  scaleY: scale,
});

/** Una forma de Konva que se pinta con su propio dibujo (el texto, la imagen). */
interface SelfDrawingShape extends Shape {
  _sceneFunc(context: Context): void;
}

/**
 * El mismo dibujo, en espejo, de izquierda a derecha, dentro de su misma caja.
 *
 * Se voltea lo que se pinta y no el nodo: con una escala negativa, el marco
 * de selección de Konva convierte el espejo en un giro de 180° al usar las
 * asas. Así el nodo, su marco, el imán y el pellizco no cambian.
 */
const mirrored =
  (draw: SceneFunc): SceneFunc =>
  (context, shape) => {
    context.translate(shape.width(), 0);
    context.scale(-1, 1);
    draw(context, shape);
  };

/**
 * El dibujo propio de la forma. Con `sceneFunc`, Konva no lo llama: se llama
 * desde aquí.
 */
const drawOwn: SceneFunc = (context, shape) =>
  (shape as SelfDrawingShape)._sceneFunc(context);

const drawMirrored = mirrored(drawOwn);

/** Escribe un texto, sin su espejo ni sus emojis aparte. */
export const drawSpacedText = withLetterSpacing(drawOwn);
const drawMirroredText = mirrored(drawSpacedText);

const drawGradientText = withLetterSpacing(drawTextKeepingEmojis);
const drawMirroredGradientText = mirrored(drawGradientText);

const drawMirroredEnteringText = mirrored(drawEnteringText);

const drawMirroredLineBackground = mirrored(drawTextLineBackground);

const drawGrowingBackground: SceneFunc = (context, tag) =>
  drawTextLineBackground(context, tag, growingRows);
const drawMirroredGrowingBackground = mirrored(drawGrowingBackground);

/** El dibujo de un elemento: en espejo si está volteado; si no, el de Konva. */
const sceneFuncFor = ({ isFlipped }: ElementDrawing) =>
  isFlipped ? drawMirrored : undefined;

/**
 * El dibujo de un texto: con su interletrado y, con degradado, con los emojis
 * aparte. Sin nada de eso, el de Konva.
 */
const textSceneFuncFor = (element: TextNodeInput) => {
  const { gradient, letterSpacing, isFlipped } = element;
  if (gradient) return isFlipped ? drawMirroredGradientText : drawGradientText;
  if (letterSpacing) return isFlipped ? drawMirroredText : drawSpacedText;
  return sceneFuncFor(element);
};

/**
 * El dibujo de la caja de fondo de un texto: un fondo por línea. Si el texto
 * está volteado, también en espejo: con las líneas alineadas a un lado, la
 * figura no es simétrica. Con «Fondo desenfocado», antes va lo que hay debajo
 * (`backdrop`), desenfocado.
 *
 * Mientras el texto entra, puede crecer con él. Con «Fondo líquido», no: esa
 * caja se funde con las de otros textos.
 */
const backgroundSceneFuncFor = (
  element: TextNodeInput,
  backdrop: BlurBackdrop | undefined,
  isEntering: boolean
): SceneFunc => {
  const { isFlipped, background } = element;
  const isGrowing =
    isEntering &&
    !background.isGooey &&
    textAnimationOf(element)?.hasGrowingBox === true;
  const [draw, drawFlipped] = isGrowing
    ? [drawGrowingBackground, drawMirroredGrowingBackground]
    : [drawTextLineBackground, drawMirroredLineBackground];
  const drawBox: SceneFunc = isFlipped ? drawFlipped : draw;
  const isBlurred = background.isEnabled && background.isBlurred;
  if (!backdrop || !isBlurred) return drawBox;
  const blur = {
    amount: background.blur,
    isFlipped,
    backdrop,
    changeRows: isGrowing ? growingRows : undefined,
  };
  return (context, tag) => {
    drawBlurredBackground(context, tag, blur);
    drawBox(context, tag);
  };
};

/** Margen interior del texto (con caja de fondo, el de la caja). */
export const textPadding = ({
  fontSize,
  background,
}: Pick<TextStyle, "fontSize" | "background">) =>
  Math.round(
    fontSize * (background.isEnabled ? background.padding : TEXT_PADDING_RATIO)
  );

/**
 * Un contorno que no se ve. Con relleno, contorno y sombra, Konva pinta la
 * forma aparte y le pone la sombra a esa imagen, no a cada línea del texto.
 *
 * Lo necesita un texto con degradado: en Safari (y en todo el iPhone), la
 * sombra de un `fillText` con degradado sale en otro sitio y recortada por
 * líneas si el texto no está a escala 1. Coloca esa sombra sin contar la
 * escala (`drawTextUnchecked`, en `CanvasRenderingContext2DBase.cpp` de WebKit).
 */
const INVISIBLE_STROKE = {
  strokeEnabled: true,
  stroke: "transparent",
  strokeWidth: 0.001,
};

const textStrokeConfig = (element: TextNodeInput) => {
  const { fontSize, stroke, shadow, gradient } = element;
  if (gradient && shadow.isEnabled && !stroke.isEnabled) {
    return INVISIBLE_STROKE;
  }
  return {
    strokeEnabled: stroke.isEnabled,
    stroke: rgbaToCss(paintedStrokeColor(element)),
    // ×2: la mitad interior del trazo queda tapada por el relleno.
    strokeWidth: fontSize * stroke.width * 2,
  };
};

/**
 * El dibujo de las letras: el de siempre o, mientras el texto entra, el de su
 * animación. Con un filtro, se pintan así y el filtro va por encima.
 */
const lettersConfig = (
  element: TextNodeInput,
  filterView: TextFilterView,
  entranceView: TextEntranceView | undefined
) => {
  const { fontSize, shadow, isFlipped } = element;
  const filter = canPaintTextFilters() ? element.filter : null;
  const animation = entranceView ? textAnimationOf(element) : null;
  const letters =
    animation && entranceView
      ? {
          ...enteringTextConfig(
            // Con un filtro, la sombra la pinta él.
            filter
              ? { ...element, shadow: { ...shadow, isEnabled: false } }
              : element,
            animation,
            drawSpacedText,
            entranceView
          ),
          sceneFunc: isFlipped ? drawMirroredEnteringText : drawEnteringText,
        }
      : { sceneFunc: textSceneFuncFor(element) };
  if (!filter) return letters;
  return {
    ...letters,
    ...filteredTextConfig(element, filter, {
      padding: textPadding(element),
      drawLetters: letters.sceneFunc ?? drawOwn,
      entrance:
        animation && entranceView
          ? {
              seconds: entranceView.seconds,
              reach: TEXT_ANIMATION_TRAITS[animation.id].reach * fontSize,
              isSharp: entranceView.isSharp ?? false,
            }
          : null,
      view: filterView,
    }),
  };
};

/**
 * Configuración de Konva para un texto: un Label (grupo) con un Tag (la caja
 * de fondo, que sigue las líneas: `drawTextLineBackground`) y el Text.
 *
 * La usan tanto los componentes del lienzo como la exportación, así que lo
 * que se ve y lo que se exporta no pueden diferir.
 *
 * Con `isBackgroundShared` (un texto de un grupo con «Fondo líquido»), el Tag
 * no pinta la caja: la pinta el grupo, junto con las de los demás textos
 * (ver `gooeySceneFunc`). `backdrop` es lo que desenfoca una caja con «Fondo
 * desenfocado»; donde no hay nada debajo (el editor de texto y la vista previa
 * del panel), no se pasa y se pinta solo el color.
 *
 * El filtro cambia solo las letras (ver `filteredText`). `filterView` dice en
 * qué momento se pinta; sin él, quieto. Sin WebGL, el texto sale sin filtro.
 *
 * Con `entranceView`, el texto está entrando con su animación, por el segundo
 * que diga (ver `enteringText`); sin él, se ve entero.
 */
export const textNodeConfig = (
  element: TextNodeInput,
  {
    isBackgroundShared = false,
    backdrop,
    filterView = { maxPixels: CANVAS_FILTER_PIXELS },
    entranceView,
  }: {
    isBackgroundShared?: boolean;
    backdrop?: BlurBackdrop;
    filterView?: TextFilterView;
    entranceView?: TextEntranceView;
  } = {}
) => {
  const { fontSize, shadow, background } = element;
  const hasOwnBackground = background.isEnabled && !isBackgroundShared;
  return {
    label: transformConfig(element),
    tag: {
      listening: false,
      fill: hasOwnBackground
        ? rgbaToCss(paintedBoxColor(background))
        : undefined,
      cornerRadius: fontSize * background.radius,
      sceneFunc: backgroundSceneFuncFor(
        element,
        backdrop,
        entranceView !== undefined
      ),
    },
    text: {
      text: element.text,
      fontFamily: getFont(element.fontId).family,
      fontSize,
      // Konva admite el peso como número en fontStyle ("500", "900"…).
      fontStyle: String(element.fontWeight),
      fill: rgbaToCss(paintedTextColor(element)),
      width: element.width ?? undefined,
      wrap: "word",
      align: element.align,
      lineHeight: element.lineHeight,
      letterSpacing: letterSpacingPx(element),
      padding: textPadding(element),
      // Contorno POR FUERA: se pinta primero y el relleno tapa su mitad
      // interior (si no, el contorno se come la letra).
      ...textStrokeConfig(element),
      fillAfterStrokeEnabled: true,
      lineJoin: "round" as const,
      shadowEnabled: shadow.isEnabled,
      shadowColor: rgbaToCss(shadow.color),
      shadowBlur: fontSize * shadow.blur,
      shadowOffsetX: fontSize * shadow.offset,
      shadowOffsetY: fontSize * shadow.offset,
      ...lettersConfig(element, filterView, entranceView),
    },
  };
};

export const imageNodeConfig = (element: ImageNodeInput) => ({
  ...transformConfig(element),
  width: element.width,
  height: element.height,
  sceneFunc: sceneFuncFor(element),
});

/** Lo que pinta la tarjeta de la canción además de su elemento. */
export interface MusicCardPaint {
  audio: AudioClip;
  /** null: sin carátula (o no se pudo abrir). */
  cover: CardCover | null;
  /** El segundo del trozo que se pinta, desde su inicio. */
  seconds: () => number;
  /** Tras pintarla: si el dibujo cambia con el tiempo (ver `drawMusicCard`). */
  onDrawn?: (isAnimated: boolean) => void;
}

/**
 * Configuración de Konva para la tarjeta de la canción: una forma que la
 * pinta entera en cada repintado, al segundo de `seconds()` y nítida a
 * cualquier zoom. Mide la tarjeta sin su sombra: el marco de selección, el
 * imán y los toques usan solo la caja.
 */
export const musicCardNodeConfig = (
  element: MusicCardElement,
  paint: MusicCardPaint
) => {
  const { width, height } = MUSIC_CARD_SIZES[element.style];
  return {
    ...transformConfig(element),
    width,
    height,
    sceneFunc: (context: Context) => {
      const isAnimated = drawMusicCard(
        context._context,
        element,
        paint.audio,
        paint.cover,
        paint.seconds()
      );
      paint.onDrawn?.(isAnimated);
    },
    hitFunc: (context: Context, shape: Shape) => {
      context.beginPath();
      context.rect(0, 0, width, height);
      context.closePath();
      context.fillStrokeShape(shape);
    },
  };
};

/** El atributo del nodo de una notificación con el segundo que pinta. */
const NOTIFICATION_SECONDS = "notificationSeconds";

/** Cambia el segundo de su animación que pinta una notificación (no la repinta). */
export const setNotificationSeconds = (node: Shape, seconds: number) => {
  node.setAttr(NOTIFICATION_SECONDS, seconds);
};

const notificationSecondsOf = (node: Shape) => {
  const seconds: unknown = node.getAttr(NOTIFICATION_SECONDS);
  return typeof seconds === "number" ? seconds : 0;
};

/**
 * Configuración de Konva para una notificación: una forma que la pinta en el
 * segundo de su animación que le toca (`setNotificationSeconds`), nítida a
 * cualquier zoom. Mide su marco abierto, sin la sombra: el marco de
 * selección, el imán y los toques usan solo ese. Su origen es la esquina del
 * lado de la cápsula (ver `NotificationElement`): abajo si se abre hacia
 * arriba.
 */
export const notificationNodeConfig = (
  element: NotificationElement,
  layout: ToastLayout
) => {
  const timing = toastTiming(element);
  const colors = notificationColors(element);
  const { width, height } = layout;
  return {
    ...transformConfig(element),
    width,
    height,
    offsetY: opensUpward(element.anchor) ? height : 0,
    sceneFunc: (context: Context, shape: Shape) => {
      paintToast(context._context, {
        layout,
        frame: toastFrameAt(notificationSecondsOf(shape), timing),
        colors,
        kind: element.kind,
        fontFamily: NOTIFICATION_FONT_FAMILY,
      });
    },
    hitFunc: (context: Context, shape: Shape) => {
      context.beginPath();
      context.rect(0, 0, width, height);
      context.closePath();
      context.fillStrokeShape(shape);
    },
  };
};

/** Cómo se pinta el sticker de clima, además de qué. */
export interface WeatherPaint {
  /** El segundo de la escena en cada repintado. */
  seconds: () => number;
  /** El lado máximo de la escena, en píxeles (ver `drawWeatherScene`). */
  maxSceneSide: number;
}

/**
 * Configuración de Konva para el sticker de clima: una forma que lo pinta
 * entero en cada repintado, al segundo de `paint.seconds()` y nítido a
 * cualquier zoom.
 */
export const weatherNodeConfig = (
  element: WeatherElement,
  paint: WeatherPaint
) => ({
  ...transformConfig(element),
  width: WEATHER_SIZE,
  height: WEATHER_SIZE,
  sceneFunc: (context: Context) => {
    drawWeather(context._context, element, paint.seconds(), paint.maxSceneSide);
  },
  hitFunc: (context: Context, shape: Shape) => {
    context.beginPath();
    context.rect(0, 0, WEATHER_SIZE, WEATHER_SIZE);
    context.closePath();
    context.fillStrokeShape(shape);
  },
});

/** Un rectángulo para tocar el elemento: la caja entera, aunque tenga huecos. */
const boxHitFunc =
  (width: number, height: number) => (context: Context, shape: Shape) => {
    context.beginPath();
    context.rect(0, 0, width, height);
    context.closePath();
    context.fillStrokeShape(shape);
  };

/**
 * Configuración de Konva para un sticker de hora o de fecha: una forma que lo
 * pinta entero en cada repintado, al segundo de `seconds()` y nítido a
 * cualquier zoom. Mide lo de su diseño con su hora o su fecha
 * (`timeDateBox`): sus fuentes tienen que estar cargadas.
 *
 * Sello se copia ya pintado: son unas 45 letras sueltas con la textura de la
 * tinta, y pintarlas en cada paso de un arrastre iba a tirones en el móvil.
 */
export const timeDateNodeConfig = (
  element: TimeElement | DateElement,
  seconds: () => number
) => {
  const { width, height } = timeDateBox(element);
  return {
    ...transformConfig(element),
    width,
    height,
    sceneFunc: (context: Context, shape: Shape) => {
      const draw = (ctx: CanvasRenderingContext2D) =>
        drawTimeDate(ctx, element, seconds());
      if (element.whatTask === "date" && element.design === "stamp") {
        const { year, month, day, color } = element;
        paintWithRaster(context._context, shape, {
          key: [year, month, day, color],
          box: { width, height },
          draw,
        });
      } else {
        forgetRaster(shape);
        draw(context._context);
      }
    },
    hitFunc: boxHitFunc(width, height),
  };
};

/**
 * Configuración de Konva para una foto con marco. `photo` es su cuadrado ya
 * recortado; sin él (aún se abre), no pinta nada.
 *
 * Se copia ya pintada: el papel, las sombras y los reflejos de un marco
 * cuestan varios milisegundos, demasiado para cada paso de un arrastre.
 */
export const photoFrameNodeConfig = (
  element: PhotoFrameElement,
  photo: HTMLCanvasElement | null
) => {
  const { crop, design, color, title } = element;
  const box = photoFrameBox(design);
  return {
    ...transformConfig(element),
    ...box,
    sceneFunc: (context: Context, shape: Shape) => {
      if (!photo) return;
      paintWithRaster(context._context, shape, {
        // El recorte también cuenta: al moverlo en el panel, el canvas de la
        // foto es siempre el mismo.
        key: [photo, crop, design, color, title, shownFrameDate(element)],
        box,
        bleed: FRAME_BLEED,
        draw: (ctx) => drawPhotoFrame(ctx, element, photo),
      });
    },
    hitFunc: boxHitFunc(box.width, box.height),
  };
};
