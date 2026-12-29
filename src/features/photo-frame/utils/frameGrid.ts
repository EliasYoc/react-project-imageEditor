import type { Point, Size } from "../../../editor/model/types";

/** El hueco entre dos marcos, respecto a lo que mide uno. */
const GAP_SHARE = 0.08;

interface FrameGrid {
  scale: number;
  /** Lo que mide la cuadrícula entera. */
  size: Size;
  /** El centro de cada marco, desde el centro de la cuadrícula. */
  centers: Point[];
}

/**
 * Reparte `count` marcos de `box` en filas dentro de `area`, lo más grandes
 * que se pueda sin pasar de `maxScale` y sin que ninguno tape a otro. Si la
 * última fila no se llena, queda centrada.
 */
export const frameGrid = (
  count: number,
  box: Size,
  area: Size,
  maxScale: number
): FrameGrid => {
  /** Lo que ocupan `boxes` marcos seguidos con sus huecos, en marcos. */
  const span = (boxes: number) => boxes + (boxes - 1) * GAP_SHARE;
  const scaleWith = (columns: number) =>
    Math.min(
      area.width / (box.width * span(columns)),
      area.height / (box.height * span(Math.ceil(count / columns)))
    );
  let columns = 1;
  for (let option = 2; option <= count; option++) {
    if (scaleWith(option) > scaleWith(columns)) columns = option;
  }
  const rows = Math.ceil(count / columns);
  const scale = Math.min(maxScale, scaleWith(columns));
  const step = {
    x: box.width * scale * (1 + GAP_SHARE),
    y: box.height * scale * (1 + GAP_SHARE),
  };

  const centers = Array.from({ length: count }, (_, index) => {
    const row = Math.floor(index / columns);
    const inRow = Math.min(columns, count - row * columns);
    return {
      x: ((index % columns) - (inRow - 1) / 2) * step.x,
      y: (row - (rows - 1) / 2) * step.y,
    };
  });
  return {
    scale,
    size: {
      width: box.width * scale * span(columns),
      height: box.height * scale * span(rows),
    },
    centers,
  };
};
