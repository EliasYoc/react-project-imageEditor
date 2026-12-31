/** El documento en la pantalla (`documentRectOnScreen`). */
interface ScreenRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

/**
 * Las líneas de la cuadrícula, como trazados de SVG (`d`), en píxeles de la
 * pantalla. Los cuadros son iguales, `cells` en el lado corto, y parten del
 * centro: así `center`, la cruz que lo marca, siempre es una de sus líneas y,
 * en el lado largo, lo que no llega a un cuadro entero se reparte entre los
 * dos bordes.
 *
 * Cada línea se ajusta a los píxeles físicos (`pixelRatio`): si no, unas
 * saldrían nítidas y otras borrosas.
 */
export const gridPaths = (
  { left, top, width, height }: ScreenRect,
  cells: number,
  pixelRatio: number
) => {
  const cellSize = Math.min(width, height) / cells;
  /** El centro de una línea de 1 px cuyo borde cae en un píxel físico. */
  const align = (position: number) =>
    Math.round((position - 0.5) * pixelRatio) / pixelRatio + 0.5;
  const verticalAt = (x: number) =>
    `M${align(left + x)} ${top}V${top + height}`;
  const horizontalAt = (y: number) =>
    `M${left} ${align(top + y)}H${left + width}`;

  /** Las que hay a los dos lados del centro, sin las del propio borde. */
  const linesAround = (
    length: number,
    lineAt: (position: number) => string
  ) => {
    const middle = length / 2;
    let path = "";
    for (
      let offset = cellSize;
      offset < middle - cellSize / 100;
      offset += cellSize
    ) {
      path += lineAt(middle - offset) + lineAt(middle + offset);
    }
    return path;
  };

  return {
    center: verticalAt(width / 2) + horizontalAt(height / 2),
    lines: linesAround(width, verticalAt) + linesAround(height, horizontalAt),
  };
};
