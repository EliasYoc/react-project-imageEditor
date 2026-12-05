import type { TextElement } from "../../../editor/model/types";

export const NORMAL_WEIGHT = 500;
export const BOLD_WEIGHT = 900;

type WeightedText = Pick<TextElement, "fontWeight">;

export const isBold = (text: WeightedText) => text.fontWeight >= 700;

/** El grosor que se ve en el botón de la barra. */
export const fontWeightLabel = (text: WeightedText) =>
  isBold(text) ? "Negrita" : "Normal";

/** El grosor que le toca al texto al pulsar el botón (o Ctrl/⌘ + B). */
export const toggledFontWeight = (text: WeightedText) =>
  isBold(text) ? NORMAL_WEIGHT : BOLD_WEIGHT;
