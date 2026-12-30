import { fromOklch, toOklch } from "../../lib/oklch";
import { contrastRatio, relativeLuminance } from "../model/color";
import type { Rgba } from "../model/types";
import { contrastingBlackOrWhite } from "./boxTextColor";

/** Con menos croma, el color es gris: su pareja es blanco o negro. */
const MIN_CHROMA = 0.03;
/**
 * Con menos contraste (WCAG), las letras se pierden en la caja. WCAG pide 3
 * para letra grande, pero la de Instagram con su azul es de 2,7 y se lee.
 */
const MIN_CONTRAST = 2.5;

const PASTEL = { lightness: 0.95, maxChroma: 0.05 } as const;
const DARK = { lightness: 0.28, maxChroma: 0.08 } as const;
/** Como mucho, esta parte del croma del color: el de uno apagado no se aviva. */
const CHROMA_RATIO = 0.6;

/**
 * El color que acompaña al principal de un texto: el de las letras si la caja
 * lleva el principal, y al revés. Es su pastel o, si no se lee sobre él (con un
 * amarillo o un verde), un tono oscuro del mismo color. La pareja de un gris es
 * blanco o negro, el que más contrasta. La transparencia no cuenta.
 */
export const partnerColor = (main: Rgba): Rgba => {
  const { chroma, hue } = toOklch(main);
  const luminance = relativeLuminance(main);
  if (chroma < MIN_CHROMA) return contrastingBlackOrWhite(luminance);
  const toneOf = ({ lightness, maxChroma }: typeof PASTEL | typeof DARK) => ({
    ...fromOklch({
      lightness,
      chroma: Math.min(maxChroma, chroma * CHROMA_RATIO),
      hue,
    }),
    a: 1,
  });
  const pastel = toneOf(PASTEL);
  return contrastRatio(luminance, relativeLuminance(pastel)) >= MIN_CONTRAST
    ? pastel
    : toneOf(DARK);
};
