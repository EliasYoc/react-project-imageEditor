import type { Size } from "../model/types";

/** Rectángulo alineado con los ejes, en píxeles del documento. */
export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Hasta dónde llega el imán de cada línea, en píxeles del documento. */
export interface Magnet {
  /** A menos de esto, el elemento se queda en la línea. */
  hold: number;
  /** Desde aquí hasta `hold`, se acerca a la línea poco a poco. */
  reach: number;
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

/**
 * Cuánto se mueve un elemento hacia la línea de `targets` más cercana a
 * alguna de `edges` (sus bordes y su centro).
 *
 * Es un imán suave: a menos de `hold`, el elemento está en la línea; de ahí a
 * `reach`, la distancia crece desde 0 hasta la real. Así no da saltos y puede
 * quedar a cualquier distancia de la línea: con un imán de todo o nada,
 * ninguna menor que su alcance era posible.
 */
const pullToNearestLine = (
  edges: readonly number[],
  targets: readonly number[],
  magnet: Magnet
): { shift: number; line: number | null } => {
  const alignments = edges.flatMap((edge) =>
    targets.map((line) => ({ shift: line - edge, line }))
  );
  const nearest = alignments.reduce((best, alignment) =>
    Math.abs(alignment.shift) < Math.abs(best.shift) ? alignment : best
  );
  const distance = Math.abs(nearest.shift);
  // Entre dos líneas muy juntas (p. ej. los dos lados de una foto casi tan
  // ancha como el documento), cada imán llega solo hasta la mitad: si no, el
  // elemento saltaría de una a otra.
  const distanceToOther = Math.min(
    ...alignments
      .filter(({ shift }) => shift * nearest.shift < 0)
      .map(({ shift }) => Math.abs(shift))
  );
  const reach = Math.min(magnet.reach, (distance + distanceToOther) / 2);
  const hold = Math.min(magnet.hold, reach / 2);

  if (distance <= hold) return nearest;
  if (distance >= reach) return { shift: 0, line: null };
  const softDistance = ((distance - hold) * reach) / (reach - hold);
  return {
    shift: Math.sign(nearest.shift) * (distance - softDistance),
    line: null,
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
  const linesOf = (length: number) =>
    canSnapToEdges ? [0, length / 2, length] : [length / 2];
  const x = pullToNearestLine(
    [box.x, box.x + box.width / 2, box.x + box.width],
    linesOf(doc.width),
    magnet
  );
  const y = pullToNearestLine(
    [box.y, box.y + box.height / 2, box.y + box.height],
    linesOf(doc.height),
    magnet
  );
  return {
    dx: x.shift,
    dy: y.shift,
    vertical: x.line === null ? [] : [x.line],
    horizontal: y.line === null ? [] : [y.line],
  };
};
