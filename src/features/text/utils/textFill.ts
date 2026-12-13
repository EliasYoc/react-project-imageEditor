import type { TextStyle } from "../../../editor/model/types";

/**
 * Lo que rellena las letras, aparte del color automático: el «Color propio»
 * o el «Degradado» de «Fuente y estilo» (solo uno a la vez).
 */
export type TextFill = "customColor" | "gradient";

/**
 * El relleno activado del texto, o null si usa el color automático. Se
 * calcula, no se guarda. Si tuviera los dos, gana el degradado, que es el que
 * se pinta.
 */
export const activeTextFill = ({
  gradient,
  customColor,
}: Pick<TextStyle, "gradient" | "customColor">): TextFill | null => {
  if (gradient) return "gradient";
  if (customColor) return "customColor";
  return null;
};
