import { Text as KonvaText } from "konva/lib/shapes/Text";

/*
 * Va aparte de `textWidth.ts`, que está en el chunk del inicio (lo importa
 * `editTextStyle`): esto solo lo usan las asas del lienzo.
 */

/**
 * Lo que se añade al ancho justo para que lo escrito quepa: Konva compara lo
 * que mide cada línea con el ancho, y con el ancho exacto una diferencia de
 * decimales la partiría.
 */
const FIT_MARGIN = 1;

/** Límites del ancho de un texto con las asas laterales, en píxeles del texto (sin su escala). */
export interface TextWidthLimits {
  min: number;
  max: number;
}

/**
 * Los trozos de un párrafo que Konva no parte si caben en una línea: las
 * palabras. Una palabra con guion se puede partir después del guion, como
 * hace Konva («bien-» y «estar»).
 */
export const unbreakableParts = (paragraph: string): string[] =>
  paragraph.split(" ").flatMap((word) => word.match(/[^-]*-|[^-]+/g) ?? []);

interface TextWidthMeasures {
  /** Lo que mide el trozo más ancho que no se parte (`unbreakableParts`). */
  widestPart: number;
  /** Lo que mide el párrafo más ancho, en una sola línea. */
  widestParagraph: number;
  /** Margen interior del texto, a cada lado. */
  padding: number;
  /** Lo más ancho que puede verse el texto (`maxTextWidth`), en píxeles del texto. */
  maxVisibleWidth: number;
}

/**
 * Límites del ancho de un texto con las asas laterales:
 * - como poco, su palabra más ancha: más estrecho, Konva la partiría por la
 *   mitad;
 * - como mucho, el texto con cada párrafo en una línea (más ancho ya no
 *   cambia nada) y sin pasar de lo que llega el ancho automático.
 *
 * Si una palabra sola es más ancha que eso, gana la palabra: el asa no deja
 * partirla, aunque el texto pase del máximo.
 */
export const textWidthLimits = ({
  widestPart,
  widestParagraph,
  padding,
  maxVisibleWidth,
}: TextWidthMeasures): TextWidthLimits => {
  const withPadding = (contentWidth: number) =>
    contentWidth + 2 * padding + FIT_MARGIN;
  const min = withPadding(widestPart);
  const max = Math.min(withPadding(widestParagraph), maxVisibleWidth);
  return { min, max: Math.max(min, max) };
};

/** Dos anchos iguales pueden no salir idénticos al dividir por la escala. */
const ROUNDING = 0.01;

/**
 * Si un ancho puesto con las asas deja el texto como con el ancho automático.
 * Entonces no se guarda: el texto crece con su tamaño de letra. Fijo, al
 * agrandar la letra se partirían las palabras y, sin sitio para una letra, no
 * se vería nada.
 */
export const isSameAsAutomaticWidth = (
  width: number,
  automaticWidth: number
): boolean =>
  width >= automaticWidth - ROUNDING &&
  width <= automaticWidth + FIT_MARGIN + ROUNDING;

/**
 * `textWidthLimits` de un nodo Text de Konva, medido con su fuente.
 * `maxVisibleWidth`, en píxeles del texto: con el texto escalado, el
 * `maxTextWidth` del lienzo dividido por su escala.
 */
export const measureTextWidthLimits = (
  text: KonvaText,
  maxVisibleWidth: number
): TextWidthLimits => {
  // Cada trozo en una línea de otro nodo: Konva lo mide como en el texto, con
  // su interletrado.
  const widestOf = (values: string[]) => {
    const lines = new KonvaText({
      fontFamily: text.fontFamily(),
      fontSize: text.fontSize(),
      fontStyle: text.fontStyle(),
      letterSpacing: text.letterSpacing(),
      text: values.join("\n"),
    });
    const width = lines.getTextWidth();
    lines.destroy();
    return width;
  };
  const paragraphs = text.text().split("\n");
  return textWidthLimits({
    widestPart: widestOf(paragraphs.flatMap(unbreakableParts)),
    widestParagraph: widestOf(paragraphs),
    padding: text.padding(),
    maxVisibleWidth,
  });
};
