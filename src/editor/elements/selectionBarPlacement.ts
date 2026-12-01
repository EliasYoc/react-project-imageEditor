import type { Point, Size } from "../model/types";

/** Un rectángulo en píxeles del área del lienzo. */
export interface ScreenRect extends Point, Size {}

/** Parte del área del lienzo que no tapan la cabecera ni la barra inferior. */
export interface FreeArea {
  top: number;
  bottom: number;
  width: number;
}

/** Separación entre el marco de selección y la barra, en píxeles. */
export const SELECTION_BAR_GAP = 8;

/** Distancia mínima entre la barra y los bordes de la zona libre, en píxeles. */
export const SELECTION_BAR_MARGIN = 8;

const clamp = (value: number, min: number, max: number) =>
  Math.max(min, Math.min(value, max));

/**
 * Dónde va la barra de un elemento seleccionado (su esquina de arriba a la
 * izquierda, en píxeles del área del lienzo), centrada con el marco:
 * - debajo del marco;
 * - si ahí no cabe (la tapa la barra inferior), encima. El marco incluye el
 *   asa de girar, así que la barra queda por encima de ella;
 * - si tampoco cabe (un elemento más alto que la zona libre, o fuera de la
 *   vista), lo más cerca posible de debajo sin salirse de la zona libre.
 */
export const placeSelectionBar = (
  frame: ScreenRect,
  bar: Size,
  area: FreeArea
): Point => {
  const highest = area.top + SELECTION_BAR_MARGIN;
  const lowest = area.bottom - SELECTION_BAR_MARGIN - bar.height;
  const fits = (y: number) => y >= highest && y <= lowest;
  const below = frame.y + frame.height + SELECTION_BAR_GAP;
  const above = frame.y - SELECTION_BAR_GAP - bar.height;

  let y: number;
  if (fits(below)) y = below;
  else if (fits(above)) y = above;
  else y = clamp(below, highest, lowest);

  const x = clamp(
    frame.x + frame.width / 2 - bar.width / 2,
    SELECTION_BAR_MARGIN,
    area.width - SELECTION_BAR_MARGIN - bar.width
  );
  return { x, y };
};
