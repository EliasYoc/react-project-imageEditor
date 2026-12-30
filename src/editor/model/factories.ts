import { createId } from "../../lib/createId";
import { readableTextColor } from "../elements/boxTextColor";
import { DEFAULT_FONT_ID } from "../elements/fonts";
import { musicCardCorner } from "../elements/musicCard/musicCardLayout";
import {
  DEFAULT_LOADING_SECONDS,
  DEFAULT_LOADING_TEXT,
  FIRST_NOTIFICATION,
  NEXT_NOTIFICATION,
  NOTIFICATION_TEXTS,
} from "../elements/notification/notificationDefaults";
import {
  firstNotificationScale,
  notificationPlacement,
} from "../elements/notification/notificationPlacement";
import {
  DEFAULT_TEMPERATURE,
  DEFAULT_WEATHER_DESIGN,
  WEATHER_SIZE,
} from "../elements/weather/weatherDefaults";
import {
  BRUSH_PRESETS,
  BRUSH_PRESET_IDS,
  usesStampShape,
} from "../engine/brushes/presets";
import { createSeed } from "../engine/brushes/random";
import type {
  BrushPresetId,
  BrushSettings,
  BrushState,
  Backdrop,
  DateElement,
  ImageElement,
  MusicCardElement,
  NewDate,
  NewImage,
  NewMusicCard,
  NewPhotoFrame,
  NewTime,
  NewWeather,
  NotificationElement,
  PhotoFrameElement,
  Point,
  Rgba,
  Size,
  StampShape,
  StrokeEntry,
  TextElement,
  TextStyle,
  TimeElement,
  WeatherElement,
} from "./types";

export const DEFAULT_CANVAS_SIZE: Size = { width: 1440, height: 2560 };

/**
 * Caja de fondo de un texto nuevo: negra al 50 %, se lee sobre cualquier
 * foto.
 */
const DEFAULT_BOX_COLOR: Rgba = { r: 0, g: 0, b: 0, a: 0.5 };

/**
 * Estilo de un texto nuevo (el tamaño depende del documento): sobre la caja
 * negra semitransparente, con el color automático que le toca (blanco) y el
 * contorno con «Contraste automático» (negro, ver `paintedStrokeColor`).
 */
export const createDefaultTextStyle = (): Omit<TextStyle, "fontSize"> => ({
  fontId: DEFAULT_FONT_ID,
  fontWeight: 500,
  color: readableTextColor(DEFAULT_BOX_COLOR),
  customColor: null,
  isMainColorInText: false,
  align: "center",
  lineHeight: 1.3,
  letterSpacing: 0,
  stroke: {
    isEnabled: false,
    customColor: null,
    width: 0.08,
  },
  shadow: {
    isEnabled: false,
    color: { r: 0, g: 0, b: 0, a: 0.5 },
    blur: 0.1,
    offset: 0.05,
  },
  background: {
    isEnabled: true,
    color: DEFAULT_BOX_COLOR,
    padding: 0.3,
    radius: 0.35,
    isGooey: false,
    isBlurred: false,
    blur: 0.4,
    blurredOpacity: 0.5,
  },
  gradient: null,
});

/**
 * Límites del tamaño de letra del slider, respecto al lado menor del documento
 * (como el de un texto nuevo, el 8 %). Con píxeles fijos (eran 8 y 600), en
 * un lienzo de 1080 los extremos eran exagerados y en una foto de 4000 el
 * máximo se quedaba corto. Hasta el 25 %, un texto de ancho automático (que
 * llega al 90 % del ancho) tiene sitio para una letra con los dos márgenes
 * más grandes de la caja (el 75 % de la letra cada uno); con 600 px en un
 * lienzo de 1080, no cabía ninguna y el texto no se pintaba.
 */
const TEXT_SIZE_RATIO = { min: 0.02, max: 0.25 } as const;

/** Límites del tamaño de letra del slider, en píxeles del documento. */
export const textSizeRange = ({ width, height }: Size) => {
  const side = Math.min(width, height);
  const min = Math.max(1, Math.round(side * TEXT_SIZE_RATIO.min));
  const max = Math.max(min + 1, Math.round(side * TEXT_SIZE_RATIO.max));
  return { min, max };
};

/**
 * Tamaño de letra de un texto nuevo: un 8 % del lado menor de lo que se ve del
 * documento (`visibleDocumentSize`). Así se lee igual en un lienzo pequeño que
 * en una foto de 4000 px, y con zoom no sale enorme (con mucho zoom se queda
 * en el mínimo del slider, que depende del documento entero: `canvas`).
 */
export const defaultFontSize = (visible: Size, canvas: Size) => {
  const { min, max } = textSizeRange(canvas);
  const size = Math.round(Math.min(visible.width, visible.height) * 0.08);
  return Math.min(max, Math.max(min, size));
};
/** Límites del tamaño de pincel que ofrece el slider. */
export const BRUSH_SIZE_RANGE = { min: 1, max: 200 } as const;

export const createInitialBrushState = (): BrushState => ({
  presetId: "pen",
  lastDrawPresetId: "pen",
  lastEraserPresetId: "eraserHard",
  color: { r: 0, g: 0, b: 0, a: 1 },
  shape: "circle",
  settings: Object.fromEntries(
    BRUSH_PRESET_IDS.map((id) => [id, { ...BRUSH_PRESETS[id].defaults }])
  ) as Record<BrushPresetId, BrushSettings>,
});

/** Trazo nuevo (sin puntos todavía) con una copia del pincel actual. */
export const createStroke = ({
  brush,
  settings,
  color,
  hasPressure = false,
  shape = "circle",
}: {
  brush: BrushPresetId;
  settings: BrushSettings;
  color: Rgba;
  hasPressure?: boolean;
  /** Figura elegida para el pincel de formas (los demás la ignoran). */
  shape?: StampShape;
}): StrokeEntry => ({
  whatTask: "stroke",
  id: createId(),
  brush,
  color: { ...color },
  size: settings.size,
  opacity: settings.opacity,
  seed: createSeed(),
  hasPressure,
  // Solo la guardan los trazos que la usan: cambiarla después no los altera.
  ...(usesStampShape(brush) && { shape }),
  points: [],
});

/** Sin capa de color: el lienzo en blanco o la foto tal cual. */
export const createInitialBackdrop = (): Backdrop => ({
  fill: null,
  opacity: 1,
  blend: "source-over",
});

/** Texto nuevo (vacío) con la esquina superior izquierda en `position`. */
export const createTextElement = ({
  id,
  zIndex,
  position,
  fontSize,
  isGooey = false,
}: {
  id: string;
  zIndex: number;
  position: Point;
  fontSize: number;
  /** Con «Fondo líquido» (y su caja de fondo, que ya sale activada). */
  isGooey?: boolean;
}): TextElement => {
  const style = createDefaultTextStyle();
  return {
    ...style,
    background: { ...style.background, isGooey },
    whatTask: "text",
    id,
    zIndex,
    x: position.x,
    y: position.y,
    rotation: 0,
    scale: 1,
    isFlipped: false,
    fontSize,
    text: "",
    width: null,
  };
};

/** Imagen nueva centrada en `center`. */
export const createImageElement = ({
  id,
  zIndex,
  src,
  width,
  height,
  center,
  animation,
}: NewImage & { id: string; zIndex: number }): ImageElement => ({
  whatTask: "image",
  id,
  zIndex,
  src,
  width,
  height,
  animation,
  x: center.x - width / 2,
  y: center.y - height / 2,
  rotation: 0,
  scale: 1,
  isFlipped: false,
});

/** La tarjeta de la canción, centrada en `center` y con el color de la carátula. */
export const createMusicCardElement = ({
  id,
  zIndex,
  style,
  center,
  scale,
}: NewMusicCard & { id: string; zIndex: number }): MusicCardElement => ({
  whatTask: "musicCard",
  id,
  zIndex,
  style,
  tone: "cover",
  color: 0,
  ...musicCardCorner(center, style, scale, 0),
  rotation: 0,
  scale,
  isFlipped: false,
});

/**
 * Una notificación nueva, en el segundo 0 (la coloca el store). La primera es
 * de Éxito, arriba en el centro (`firstNotificationScale`). Las siguientes son
 * de Info y copian de `previous` el sitio, el tamaño y el fondo.
 */
export const createNotificationElement = ({
  id,
  zIndex,
  previous,
  canvasSize,
}: {
  id: string;
  zIndex: number;
  previous: NotificationElement | null;
  canvasSize: Size;
}): NotificationElement => {
  const { kind, staySeconds } = previous
    ? NEXT_NOTIFICATION
    : FIRST_NOTIFICATION;
  const anchor = previous?.anchor ?? "top-center";
  const scale = previous?.scale ?? firstNotificationScale(canvasSize);
  const placement = previous
    ? { x: previous.x, y: previous.y, rotation: previous.rotation }
    : notificationPlacement(anchor, canvasSize, scale);
  return {
    whatTask: "notification",
    id,
    zIndex,
    ...placement,
    scale,
    isFlipped: false,
    kind,
    ...NOTIFICATION_TEXTS[kind],
    isLoading: false,
    loadingText: DEFAULT_LOADING_TEXT,
    loadingSeconds: DEFAULT_LOADING_SECONDS,
    staySeconds,
    theme: previous?.theme ?? "light",
    hasColorBackground: previous?.hasColorBackground ?? false,
    anchor,
    tone: previous?.tone ?? 0,
    startSeconds: 0,
  };
};

/**
 * El sticker de clima nuevo, centrado en `center`: Soleado, «Animado» y a
 * 24 °C (o 75 °F, si empieza en °F).
 */
export const createWeatherElement = ({
  id,
  zIndex,
  center,
  scale,
  unit,
}: NewWeather & { id: string; zIndex: number }): WeatherElement => {
  const half = (WEATHER_SIZE * scale) / 2;
  return {
    whatTask: "weather",
    id,
    zIndex,
    x: center.x - half,
    y: center.y - half,
    rotation: 0,
    scale,
    isFlipped: false,
    design: DEFAULT_WEATHER_DESIGN,
    typed: { value: DEFAULT_TEMPERATURE[unit], unit },
    unit,
    isAnimated: true,
  };
};

/** Un sticker de hora nuevo, sin girar y «Animado». */
export const createTimeElement = (
  newTime: NewTime & { id: string; zIndex: number }
): TimeElement => ({
  whatTask: "time",
  ...newTime,
  rotation: 0,
  isFlipped: false,
  isAnimated: true,
});

/** Una foto con marco nueva, sin girar y sin título, con su fecha a la vista. */
export const createPhotoFrameElement = (
  newFrame: NewPhotoFrame & { id: string; zIndex: number }
): PhotoFrameElement => ({
  whatTask: "photoFrame",
  ...newFrame,
  rotation: 0,
  isFlipped: false,
  title: "",
  customDate: null,
  isDateShown: true,
});

/** Un sticker de fecha nuevo, sin girar. */
export const createDateElement = (
  newDate: NewDate & { id: string; zIndex: number }
): DateElement => ({
  whatTask: "date",
  ...newDate,
  rotation: 0,
  isFlipped: false,
});
