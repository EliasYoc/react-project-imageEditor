import { contrastRatio, relativeLuminance } from "../model/color";
import type { Rgba, TextStyle } from "../model/types";
import { fillLuminance, paintedStrokeColor } from "./boxTextColor";

/**
 * Fondos sobre los que se ve un texto: blanco, o gris oscuro si el texto es
 * claro. Los usan la vista previa del panel «Fuente y estilo» y la capa que
 * oscurece el lienzo mientras se escribe.
 */
export const LIGHT_BACKDROP: Rgba = { r: 255, g: 255, b: 255, a: 1 };
export const DARK_BACKDROP: Rgba = { r: 43, g: 43, b: 43, a: 1 };

type PaintedStyle = Pick<
  TextStyle,
  "color" | "customColor" | "gradient" | "stroke" | "background"
>;

/**
 * Luminosidad de los colores que se ven pintados junto al fondo: con caja,
 * solo la de la caja (las letras quedan dentro de ella); sin caja, el
 * relleno (la media de los colores de un degradado) y el contorno.
 */
const paintedLuminances = (style: PaintedStyle): number[] => {
  const { stroke, background } = style;
  if (background.isEnabled) return [relativeLuminance(background.color)];
  const fill = fillLuminance(style);
  return stroke.isEnabled
    ? [fill, relativeLuminance(paintedStrokeColor(style))]
    : [fill];
};

/**
 * Fondo sobre el que se lee bien un texto: blanco, salvo que los colores del texto se vean
 * mejor sobre gris oscuro. Gana el fondo donde el color peor visto tiene más
 * contraste: un texto negro con contorno blanco se ve sobre gris, donde ese
 * contorno no desaparece. La sombra y la transparencia no cuentan.
 */
export const readableBackdrop = (style: PaintedStyle): Rgba => {
  const luminances = paintedLuminances(style);
  const worstContrast = (backdrop: Rgba) =>
    Math.min(
      ...luminances.map((luminance) =>
        contrastRatio(luminance, relativeLuminance(backdrop))
      )
    );
  return worstContrast(LIGHT_BACKDROP) >= worstContrast(DARK_BACKDROP)
    ? LIGHT_BACKDROP
    : DARK_BACKDROP;
};
