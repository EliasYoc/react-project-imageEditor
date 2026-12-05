import type { Size } from "../model/types";
import type { TextNodeInput } from "./nodeConfig";
import { createTextLabel } from "./textShape";

/**
 * Cuánto mide la caja de un texto con su estilo (tamaño sin escalar ni girar,
 * en píxeles del documento): los mismos nodos que dibujan el lienzo, la
 * exportación y la vista previa, así que lo medido es lo que se ve.
 *
 * La fuente tiene que estar cargada (`isFontReady`): Konva mide con la que
 * haya, y con la de reserva el resultado no es el del texto dibujado.
 */
export const measureTextBox = (
  element: TextNodeInput,
  maxWidth: number
): Size => {
  const { label } = createTextLabel(element, maxWidth);
  const size = { width: label.width(), height: label.height() };
  label.destroy();
  return size;
};
