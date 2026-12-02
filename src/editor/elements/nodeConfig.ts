import type { Context } from "konva/lib/Context";
import type { Shape } from "konva/lib/Shape";
import { rgbaToCss } from "../model/color";
import type { TextStyle } from "../model/types";
import { getFont } from "./fonts";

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
 * Pinta la forma en espejo, de izquierda a derecha, dentro de su misma caja.
 *
 * Se voltea lo que se pinta y no el nodo: con una escala negativa, el marco
 * de selección de Konva convierte el espejo en un giro de 180° al usar las
 * asas. Así el nodo, su marco, el imán y el pellizco no cambian.
 */
const drawMirrored = (context: Context, shape: Shape) => {
  context.translate(shape.width(), 0);
  context.scale(-1, 1);
  // Con `sceneFunc`, Konva no llama al dibujo propio de la forma: se llama
  // aquí, ya en espejo.
  (shape as SelfDrawingShape)._sceneFunc(context);
};

/** El dibujo de un elemento: en espejo si está volteado; si no, el de Konva. */
const sceneFuncFor = ({ isFlipped }: ElementDrawing) =>
  isFlipped ? drawMirrored : undefined;

/** Margen interior del texto (con caja de fondo, el de la caja). */
export const textPadding = ({
  fontSize,
  background,
}: Pick<TextStyle, "fontSize" | "background">) =>
  Math.round(
    fontSize * (background.isEnabled ? background.padding : TEXT_PADDING_RATIO)
  );

/**
 * Configuración de Konva para un texto: un Label (grupo) con un Tag (la caja
 * de fondo) y el Text.
 *
 * La usan tanto los componentes del lienzo como la exportación, así que lo
 * que se ve y lo que se exporta no pueden diferir.
 */
export const textNodeConfig = (element: TextNodeInput) => {
  const { fontSize, stroke, shadow, background } = element;
  return {
    label: transformConfig(element),
    tag: {
      listening: false,
      fill: background.isEnabled ? rgbaToCss(background.color) : undefined,
      cornerRadius: fontSize * background.radius,
    },
    text: {
      text: element.text,
      fontFamily: getFont(element.fontId).family,
      fontSize,
      // Konva admite el peso como número en fontStyle ("500", "900"…).
      fontStyle: String(element.fontWeight),
      fill: rgbaToCss(element.color),
      width: element.width ?? undefined,
      wrap: "word",
      align: element.align,
      lineHeight: element.lineHeight,
      padding: textPadding(element),
      // Contorno POR FUERA: se pinta primero y el relleno tapa su mitad
      // interior (si no, el contorno se come la letra).
      strokeEnabled: stroke.isEnabled,
      stroke: rgbaToCss(stroke.color),
      // ×2: la mitad interior del trazo queda tapada por el relleno.
      strokeWidth: fontSize * stroke.width * 2,
      fillAfterStrokeEnabled: true,
      lineJoin: "round" as const,
      shadowEnabled: shadow.isEnabled,
      shadowColor: rgbaToCss(shadow.color),
      shadowBlur: fontSize * shadow.blur,
      shadowOffsetX: fontSize * shadow.offset,
      shadowOffsetY: fontSize * shadow.offset,
      // La caja de fondo es simétrica: basta con voltear las letras.
      sceneFunc: sceneFuncFor(element),
    },
  };
};

export const imageNodeConfig = (element: ImageNodeInput) => ({
  ...transformConfig(element),
  width: element.width,
  height: element.height,
  sceneFunc: sceneFuncFor(element),
});
