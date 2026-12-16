import { createId } from "../../lib/createId";
import {
  contrastingStrokeColor,
  readableTextColor,
} from "../elements/boxTextColor";
import { DEFAULT_FONT_ID } from "../elements/fonts";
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
  ImageElement,
  NewImage,
  Point,
  Rgba,
  Size,
  StampShape,
  StrokeEntry,
  TextElement,
  TextStyle,
} from "./types";

export const DEFAULT_CANVAS_SIZE: Size = { width: 1440, height: 2560 };

/**
 * Caja de fondo de un texto nuevo: negra al 50 %, se lee sobre cualquier
 * foto.
 */
const DEFAULT_BOX_COLOR: Rgba = { r: 0, g: 0, b: 0, a: 0.5 };
const DEFAULT_TEXT_COLOR = readableTextColor(DEFAULT_BOX_COLOR);

/**
 * Estilo de un texto nuevo (el tamaño depende del documento): sobre la caja
 * negra semitransparente, con el color automático que le toca (blanco) y el
 * contorno que contrasta con él (negro).
 */
export const createDefaultTextStyle = (): Omit<TextStyle, "fontSize"> => ({
  fontId: DEFAULT_FONT_ID,
  fontWeight: 500,
  color: DEFAULT_TEXT_COLOR,
  customColor: null,
  align: "center",
  lineHeight: 1.15,
  stroke: {
    isEnabled: false,
    color: contrastingStrokeColor(DEFAULT_TEXT_COLOR),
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
    padding: 0.25,
    radius: 0.2,
    isGooey: false,
  },
  gradient: null,
});

/** Límites del tamaño de texto que ofrece el slider (píxeles del documento). */
export const TEXT_SIZE_RANGE = { min: 8, max: 600 } as const;

/**
 * Tamaño de letra de un texto nuevo: un 8 % del lado menor de lo que se ve del
 * documento (`visibleDocumentSize`). Así se lee igual en un lienzo pequeño que
 * en una foto de 4000 px, y con zoom no sale enorme (con mucho zoom se queda
 * en el mínimo del slider).
 */
export const defaultFontSize = ({ width, height }: Size) =>
  Math.min(
    TEXT_SIZE_RANGE.max,
    Math.max(TEXT_SIZE_RANGE.min, Math.round(Math.min(width, height) * 0.08))
  );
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
