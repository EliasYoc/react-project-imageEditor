import type { Box } from "konva/lib/shapes/Transformer";
import type { TextWidthLimits } from "../elements/textWidthLimits";
import type { Point } from "../model/types";

/** Las asas de los lados del marco de un texto. */
export type SideAnchor = "middle-left" | "middle-right";

/**
 * Las asas de los lados de un texto cambian su ancho (el texto se reparte en
 * más o menos líneas) en lugar de estirar las letras.
 */
export const isSideAnchor = (
  anchor: string | null | undefined
): anchor is SideAnchor =>
  anchor === "middle-left" || anchor === "middle-right";

interface SideHandleFit {
  anchor: SideAnchor;
  /** Ancho del texto ahora, en píxeles del texto (sin su escala). */
  width: number;
  limits: TextWidthLimits;
  /** Píxeles del marco por cada píxel del texto. */
  scale: number;
}

/**
 * El ancho que toma el texto con el asa donde la deja el puntero, dentro de
 * sus límites, y el marco que le corresponde, con el lado contrario al asa
 * quieto. Va en el `boundBoxFunc` del Transformer: sus marcos están en
 * píxeles de la pantalla, girados `rotation` radianes, y `newBox` es el que
 * sigue al puntero (con ancho negativo si cruzó al otro lado).
 *
 * El marco siempre queda con ancho positivo: si no, Konva pasaría el asa al
 * otro lado y movería el texto.
 */
export const fitSideHandle = (
  oldBox: Box,
  newBox: Box,
  { anchor, width, limits, scale }: SideHandleFit
): { width: number; box: Box } => {
  const pointerWidth = width + (newBox.width - oldBox.width) / scale;
  const fittedWidth = Math.min(Math.max(pointerWidth, limits.min), limits.max);
  const boxWidth = oldBox.width + (fittedWidth - width) * scale;
  // Con el asa izquierda, el lado quieto es el derecho: la esquina de arriba
  // a la izquierda se desplaza lo que cambia el ancho, a lo largo del marco.
  const shift = anchor === "middle-left" ? oldBox.width - boxWidth : 0;
  return {
    width: fittedWidth,
    box: {
      ...oldBox,
      x: oldBox.x + shift * Math.cos(oldBox.rotation),
      y: oldBox.y + shift * Math.sin(oldBox.rotation),
      width: boxWidth,
    },
  };
};

interface SideHandleMove {
  anchor: SideAnchor;
  /** Dónde estaba el texto (su Label) al empezar el gesto. */
  start: Point;
  /** Su ancho al empezar el gesto y el de ahora, en píxeles del texto. */
  startWidth: number;
  width: number;
  /** Su giro, en grados, y su escala. */
  rotation: number;
  scale: number;
}

/**
 * Dónde queda el texto con su nuevo ancho: el lado contrario al asa no se
 * mueve. Se calcula desde el principio del gesto y no con lo que mueve Konva
 * en cada paso: con contorno, el marco es más ancho que el texto y ese
 * desfase se acumulaba.
 */
export const sideHandlePosition = ({
  anchor,
  start,
  startWidth,
  width,
  rotation,
  scale,
}: SideHandleMove): Point => {
  if (anchor === "middle-right") return start;
  const shift = (width - startWidth) * scale;
  const angle = (rotation * Math.PI) / 180;
  return {
    x: start.x - shift * Math.cos(angle),
    y: start.y - shift * Math.sin(angle),
  };
};
