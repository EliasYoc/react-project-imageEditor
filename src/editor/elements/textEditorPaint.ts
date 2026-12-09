import type { Size, TextStyle } from "../model/types";
import { textBleed } from "./textBleed";

/**
 * Lo que puede salirse una letra de su línea, respecto al tamaño de letra:
 * los acentos de las mayúsculas, las colas de las cursivas o los adornos de
 * las fuentes decorativas (Kablammo), sobre todo con un interlineado corto.
 */
const GLYPH_OVERFLOW_RATIO = 0.5;

/**
 * Píxeles como mucho del dibujo del editor: Safari en iOS no pinta un canvas
 * de más de 16 777 216 píxeles (4096 × 4096). Solo llega a ese tope un
 * texto muy largo.
 */
const MAX_PAINT_PIXELS = 16_000_000;

/**
 * Margen alrededor de la caja del texto en el dibujo del editor (en píxeles
 * del documento): lo que se salen el contorno, la sombra y las letras.
 */
export const editorPaintMargin = (
  style: Pick<TextStyle, "fontSize" | "stroke" | "shadow">
) => textBleed(style) + style.fontSize * GLYPH_OVERFLOW_RATIO;

/**
 * Cuántos píxeles tiene el dibujo del editor por cada uno del texto: tantos
 * como se ven en pantalla (`screenScale` × `devicePixelRatio`), así que se ve
 * nítido aunque el editor agrande el texto, sin pasar de MAX_PAINT_PIXELS.
 *
 * `size` es lo que mide el dibujo sin escalar, con su margen.
 */
export const editorPaintPixelRatio = (
  size: Size,
  screenScale: number,
  devicePixelRatio: number
) => {
  const sharpRatio = screenScale * devicePixelRatio;
  const area = size.width * size.height;
  if (area <= 0) return sharpRatio;
  return Math.min(sharpRatio, Math.sqrt(MAX_PAINT_PIXELS / area));
};
