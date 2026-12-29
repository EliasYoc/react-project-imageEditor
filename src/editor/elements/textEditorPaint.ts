import type { Size, TextStyle } from "../model/types";
import { GLYPH_OVERFLOW_RATIO, textBleed } from "./textBleed";

/**
 * Píxeles como mucho del dibujo del editor: Safari en iOS no pinta un canvas
 * de más de 16 777 216 píxeles (4096 × 4096). Solo llega a ese tope un
 * texto muy largo.
 */
const MAX_PAINT_PIXELS = 16_000_000;

/**
 * Margen alrededor de la caja del texto en el dibujo del editor (en píxeles
 * del documento): lo que se salen el contorno, la sombra, el filtro y las
 * letras.
 */
export const editorPaintMargin = (
  style: Pick<TextStyle, "fontSize" | "stroke" | "shadow" | "filter">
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
