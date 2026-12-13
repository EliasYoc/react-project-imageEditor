import type { TextStyle } from "../model/types";

/**
 * Margen que necesitan el contorno y la sombra, que se pintan fuera de la
 * caja del texto (en píxeles del documento). Lo usan la vista previa del
 * panel «Fuente y estilo» y el dibujo del editor de texto.
 */
export const textBleed = ({
  fontSize,
  stroke,
  shadow,
}: Pick<TextStyle, "fontSize" | "stroke" | "shadow">): number =>
  fontSize *
  Math.max(
    stroke.isEnabled ? stroke.width : 0,
    shadow.isEnabled ? shadow.offset + shadow.blur : 0
  );
