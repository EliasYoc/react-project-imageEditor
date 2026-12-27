import type { Point, Size } from "../model/types";
import { gestureDistance, pulledDistance, type Magnet } from "./magnet";

/** Rectángulo alineado con los ejes, en píxeles del documento. */
export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface SnapResult {
  /** Desplazamiento a aplicar (0 si ninguna línea lo atrae). */
  dx: number;
  dy: number;
  /**
   * Guías a dibujar: x de las verticales e y de las horizontales. Solo las de
   * las líneas en las que está el elemento, no las que lo atraen.
   */
  vertical: number[];
  horizontal: number[];
}

interface NearestLine {
  /** Lo que falta para llegar a la línea, con su signo. */
  shift: number;
  line: number;
  /** El imán de esa línea. */
  magnet: Magnet;
}

/**
 * La línea de `targets` más cercana a alguna de `edges` (los bordes y el
 * centro del elemento).
 *
 * Entre dos líneas muy juntas (p. ej. los dos lados de una foto casi tan ancha
 * como el documento), cada imán llega solo hasta la mitad: si no, el elemento
 * saltaría de una a otra.
 */
const nearestLine = (
  edges: readonly number[],
  targets: readonly number[],
  magnet: Magnet
): NearestLine => {
  const alignments = edges.flatMap((edge) =>
    targets.map((line) => ({ shift: line - edge, line }))
  );
  const nearest = alignments.reduce((best, alignment) =>
    Math.abs(alignment.shift) < Math.abs(best.shift) ? alignment : best
  );
  const distanceToOther = Math.min(
    ...alignments
      .filter(({ shift }) => shift * nearest.shift < 0)
      .map(({ shift }) => Math.abs(shift))
  );
  const room = (Math.abs(nearest.shift) + distanceToOther) / 2;
  const reach = Math.min(magnet.reach, room);
  return {
    ...nearest,
    magnet: { hold: Math.min(magnet.hold, reach / 2), reach },
  };
};

/** La línea del documento más cercana en cada eje. */
const nearestLines = (
  box: Box,
  doc: Size,
  magnet: Magnet,
  canSnapToEdges: boolean
) => {
  const linesOf = (length: number) =>
    canSnapToEdges ? [0, length / 2, length] : [length / 2];
  const nearestOnAxis = (start: number, size: number, docLength: number) =>
    nearestLine(
      [start, start + size / 2, start + size],
      linesOf(docLength),
      magnet
    );
  return {
    x: nearestOnAxis(box.x, box.width, doc.width),
    y: nearestOnAxis(box.y, box.height, doc.height),
  };
};

/**
 * Ajuste ("snapping") de un elemento a los bordes y al centro del documento.
 * `magnet` va en píxeles del documento (quien llama lo convierte desde
 * píxeles de pantalla, para que el imán se sienta igual con cualquier zoom).
 * Con `canSnapToEdges` en false, solo se ajusta al centro del documento.
 */
export const snapToDocument = (
  box: Box,
  doc: Size,
  magnet: Magnet,
  canSnapToEdges = true
): SnapResult => {
  const { x, y } = nearestLines(box, doc, magnet, canSnapToEdges);
  const pull = ({ shift, line, magnet }: NearestLine) => {
    const distance = Math.abs(shift);
    const pulled = pulledDistance(distance, magnet);
    return {
      shift: Math.sign(shift) * (distance - pulled),
      guides: pulled === 0 ? [line] : [],
    };
  };
  const pulledX = pull(x);
  const pulledY = pull(y);
  return {
    dx: pulledX.shift,
    dy: pulledY.shift,
    vertical: pulledX.guides,
    horizontal: pulledY.guides,
  };
};

/**
 * Lo que hay que sumar a la posición que pide el gesto, desde que empieza, para
 * que un elemento que descansa cerca de una línea no se mueva al agarrarlo.
 */
export const gripOffset = (
  box: Box,
  doc: Size,
  magnet: Magnet,
  canSnapToEdges = true
): Point => {
  const { x, y } = nearestLines(box, doc, magnet, canSnapToEdges);
  const offset = ({ shift, magnet }: NearestLine) => {
    const distance = Math.abs(shift);
    return Math.sign(shift) * (distance - gestureDistance(distance, magnet));
  };
  return { x: offset(x), y: offset(y) };
};
