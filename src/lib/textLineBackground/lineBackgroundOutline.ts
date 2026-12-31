/**
 * Contorno del fondo de un texto línea a línea, como en Instagram o Telegram:
 * cada línea tiene un fondo de su ancho y todos forman una sola figura.
 * Una esquina que sobresale se redondea hacia fuera, y donde una línea más
 * estrecha se junta con una más ancha, una curva hacia dentro las une.
 *
 * Es solo geometría (sin Konva ni el editor): devuelve las esquinas del
 * contorno, cada una con su radio, para dibujarlas en cualquier canvas.
 */

/** Alineación de las líneas dentro de la caja del texto. */
export type LineAlign = "left" | "center" | "right";

/** Cómo quedó repartido un texto en líneas, en píxeles. */
export interface TextLinesLayout {
  /** Ancho de lo escrito en cada línea, sin el margen. */
  lineWidths: readonly number[];
  /** Ancho de la caja del texto entera, con su margen. */
  boxWidth: number;
  /** Alto de la caja del texto entera, con su margen. */
  boxHeight: number;
  /** Margen interior: el fondo de cada línea sobresale esto a cada lado. */
  padding: number;
  /** Alto de cada línea (tamaño de letra × interlineado). */
  lineHeight: number;
  align: LineAlign;
}

export interface LineBackgroundStyle {
  cornerRadius: number;
  /**
   * Ancho mínimo de lo escrito en una línea: así una línea vacía no corta la
   * figura en dos.
   */
  minLineWidth: number;
  /**
   * Los escalones más cortos que esto (en cada lado) se igualan, aunque las
   * esquinas sean rectas: la línea más estrecha toma el ancho de la otra.
   * Con esquinas redondas se igualan también los que no tienen sitio para
   * sus dos curvas (ver `shortestKeptStep`).
   */
  minStep: number;
}

interface Point {
  x: number;
  y: number;
}

/** Una esquina del contorno y el radio con que se redondea. */
export interface OutlineCorner extends Point {
  radius: number;
}

/** El fondo de una línea: un rectángulo, pegado a los de sus vecinas. */
export interface LineRow {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

/** Qué parte del espacio libre de la caja queda a la izquierda de una línea. */
const FREE_SPACE_ON_LEFT: Record<LineAlign, number> = {
  left: 0,
  center: 0.5,
  right: 1,
};

/**
 * Ancho del fondo de cada línea: lo escrito (como poco `minLineWidth`) más el
 * margen a los dos lados, sin pasar del ancho de la caja.
 */
const rowWidths = (
  { lineWidths, padding, boxWidth }: TextLinesLayout,
  { minLineWidth }: LineBackgroundStyle
) =>
  lineWidths.map((width) =>
    Math.min(Math.max(width, minLineWidth) + 2 * padding, boxWidth)
  );

/**
 * Cuánto sobresale una línea de la otra en cada lado con escalón. Centradas,
 * la diferencia se reparte entre los dos lados.
 */
const stepPerSide = (upper: number, lower: number, align: LineAlign) => {
  const difference = Math.abs(upper - lower);
  return align === "center" ? difference / 2 : difference;
};

/**
 * Iguala las líneas vecinas que casi miden lo mismo: las dos toman el ancho
 * de la más ancha. Se repite hasta que no queda ningún escalón pequeño,
 * porque ensanchar una línea puede dejar uno pequeño con la siguiente.
 */
export const equalizeSmallSteps = (
  widths: readonly number[],
  align: LineAlign,
  minStep: number
): number[] => {
  const result = [...widths];
  let hasChanged = true;
  while (hasChanged) {
    hasChanged = false;
    for (let index = 0; index < result.length - 1; index++) {
      const upper = result[index];
      const lower = result[index + 1];
      const step = stepPerSide(upper, lower, align);
      if (step === 0 || step >= minStep) continue;
      const wider = Math.max(upper, lower);
      result[index] = wider;
      result[index + 1] = wider;
      hasChanged = true;
    }
  }
  return result;
};

/**
 * El escalón más corto que se deja sin igualar, en cada lado: el que tiene
 * sitio para sus dos curvas enteras, la de fuera y la de dentro. En uno más
 * corto, las curvas se encogerían (`withRadii`) y el borde tendría curvas de
 * tamaños distintos, con muescas donde son pequeñas.
 *
 * Una curva entre dos líneas no pasa de media línea de alto (`withRadii`):
 * con las esquinas más redondas que eso, basta con sitio para dos de media
 * línea.
 */
const shortestKeptStep = (
  { lineHeight }: TextLinesLayout,
  { cornerRadius, minStep }: LineBackgroundStyle
) => Math.max(minStep, 2 * Math.min(cornerRadius, lineHeight / 2));

/**
 * El rectángulo de cada línea. Se colocan como las letras de Konva: con la
 * alineación dentro del ancho de la caja. A lo alto se tocan, sin huecos; la
 * primera llega arriba de la caja y la última abajo (el margen de arriba y el
 * de abajo).
 */
const rowsOf = (
  layout: TextLinesLayout,
  widths: readonly number[]
): LineRow[] => {
  const { boxWidth, boxHeight, padding, lineHeight, align } = layout;
  const lastIndex = widths.length - 1;
  return widths.map((width, index) => {
    const left = (boxWidth - width) * FREE_SPACE_ON_LEFT[align];
    return {
      left,
      right: left + width,
      top: index === 0 ? 0 : padding + index * lineHeight,
      bottom:
        index === lastIndex ? boxHeight : padding + (index + 1) * lineHeight,
    };
  });
};

const isSamePoint = (a: Point, b: Point) => a.x === b.x && a.y === b.y;

/** `point` está en la recta que va de `previous` a `next` (en vertical o en horizontal). */
const isOnStraightLine = (previous: Point, point: Point, next: Point) =>
  (previous.x === point.x && point.x === next.x) ||
  (previous.y === point.y && point.y === next.y);

/**
 * Quita los puntos que no son esquinas: los repetidos y los que quedan en
 * medio de un lado recto (entre dos líneas del mismo ancho).
 */
const keepCorners = (points: readonly Point[]): Point[] => {
  const distinct = points.filter(
    (point, index) => !isSamePoint(point, points[(index + 1) % points.length])
  );
  return distinct.filter(
    (point, index) =>
      !isOnStraightLine(
        distinct[(index - 1 + distinct.length) % distinct.length],
        point,
        distinct[(index + 1) % distinct.length]
      )
  );
};

/**
 * Las esquinas del contorno, en el sentido de las agujas del reloj: baja por
 * el lado derecho de las líneas y sube por el izquierdo.
 */
const outlinePoints = (rows: readonly LineRow[]): Point[] => {
  const rightSide = rows.flatMap((row) => [
    { x: row.right, y: row.top },
    { x: row.right, y: row.bottom },
  ]);
  const leftSide = [...rows].reverse().flatMap((row) => [
    { x: row.left, y: row.bottom },
    { x: row.left, y: row.top },
  ]);
  return keepCorners([...rightSide, ...leftSide]);
};

/** Largo de un lado: todos son verticales u horizontales. */
const sideLength = (a: Point, b: Point) =>
  Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

/**
 * El radio de cada esquina: como mucho la mitad de cada lado que la toca,
 * para que las curvas de un mismo lado no se pisen (una línea baja lleva
 * curvas más pequeñas; los escalones cortos ya se igualaron, ver
 * `shortestKeptStep`).
 */
const withRadii = (
  points: readonly Point[],
  cornerRadius: number
): OutlineCorner[] =>
  points.map((point, index) => {
    const previous = points[(index - 1 + points.length) % points.length];
    const next = points[(index + 1) % points.length];
    return {
      ...point,
      radius: Math.min(
        cornerRadius,
        sideLength(previous, point) / 2,
        sideLength(point, next) / 2
      ),
    };
  });

/** El fondo de cada línea, de arriba abajo, con los que casi miden igual ya igualados. */
export const lineBackgroundRows = (
  layout: TextLinesLayout,
  style: LineBackgroundStyle
): LineRow[] =>
  rowsOf(
    layout,
    equalizeSmallSteps(
      rowWidths(layout, style),
      layout.align,
      shortestKeptStep(layout, style)
    )
  );

/**
 * Las esquinas de la figura que forman unos fondos de línea, con su radio.
 * Vacío si no hay nada que pintar (una caja sin ancho o sin alto).
 */
export const rowsOutline = (
  rows: readonly LineRow[],
  cornerRadius: number
): OutlineCorner[] => withRadii(outlinePoints(rows), cornerRadius);

/** Las esquinas del fondo de un texto, línea a línea, con su radio. */
export const lineBackgroundOutline = (
  layout: TextLinesLayout,
  style: LineBackgroundStyle
): OutlineCorner[] =>
  rowsOutline(lineBackgroundRows(layout, style), style.cornerRadius);
