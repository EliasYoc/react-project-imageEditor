import { TEXT_FILTER_TRAITS } from "../engine/textFilters/textFilterTraits";
import type { TextFilterId, TextStyle } from "../model/types";

/**
 * Lo que puede salirse una letra de su línea, respecto al tamaño de letra:
 * los acentos de las mayúsculas, las colas de las cursivas o los adornos de
 * las fuentes decorativas (Kablammo), sobre todo con un interlineado corto.
 */
export const GLYPH_OVERFLOW_RATIO = 0.5;

/**
 * Margen que necesitan el contorno, la sombra y el filtro, que se pintan fuera
 * de la caja del texto (en píxeles del documento). Lo usan la vista previa del
 * panel «Fuente y estilo» y el dibujo del editor de texto.
 */
export const textBleed = ({
  fontSize,
  stroke,
  shadow,
  filter,
}: Pick<TextStyle, "fontSize" | "stroke" | "shadow" | "filter">): number =>
  fontSize *
  (Math.max(
    stroke.isEnabled ? stroke.width : 0,
    shadow.isEnabled ? shadow.offset + shadow.blur : 0
  ) +
    (filter ? TEXT_FILTER_TRAITS[filter].reach : 0));

/**
 * Hasta dónde se pinta un texto con filtro alrededor de sus letras, en píxeles
 * del documento. Las letras mismas se pueden salir de su línea.
 */
export const filteredTextReach = (
  style: Pick<TextStyle, "fontSize" | "stroke" | "shadow">,
  filter: TextFilterId
) =>
  textBleed({ ...style, filter: null }) +
  style.fontSize *
    Math.max(GLYPH_OVERFLOW_RATIO, TEXT_FILTER_TRAITS[filter].reach);
