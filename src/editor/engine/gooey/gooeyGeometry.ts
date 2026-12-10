import type { OutlineCorner } from "../../../lib/textLineBackground/lineBackgroundOutline";
import type { Point, Rgba, Size } from "../../model/types";

/**
 * Alcance de la atracción entre dos cajas (`k` de la unión suave), respecto
 * al tamaño de letra con que se ve el texto. El puente aparece cuando el
 * hueco entre las cajas es menor que la mitad: con 1, media letra.
 */
export const GOOEY_REACH_RATIO = 1;

/** Cajas que funde como mucho el shader: las recorre en bucles de tamaño fijo. */
export const MAX_GOOEY_BOXES = 16;

/**
 * Esquinas que caben en la textura de datos del shader, sumando las de todas
 * las cajas de un grupo. Un grupo con más (decenas de líneas de anchos
 * distintos) no se funde: cada caja se pinta como siempre.
 */
export const MAX_GOOEY_CORNERS = 1024;

/**
 * Transformación afín, como la de Konva (`Transform.m`):
 * x' = a·x + c·y + e, y' = b·x + d·y + f.
 */
export type AffineMatrix = readonly [
  a: number,
  b: number,
  c: number,
  d: number,
  e: number,
  f: number,
];

/** La caja de fondo de un texto, como sale de Konva. */
export interface GooeyBoxInput {
  /** Su contorno, en coordenadas de la caja y sin espejo (`textLineBackgroundCorners`). */
  corners: readonly OutlineCorner[];
  /** Ancho de la caja: para voltearla dentro de su sitio. */
  boxWidth: number;
  isFlipped: boolean;
  /** De coordenadas de la caja a píxeles del canvas donde se pinta. */
  toPixels: AffineMatrix;
  /** Tamaño de letra, en coordenadas de la caja. */
  fontSize: number;
  color: Rgba;
}

/** Un rectángulo de píxeles enteros del canvas. */
export interface PixelRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Lo que necesita el shader para pintar un grupo, en píxeles del canvas. */
export interface GooeyScene {
  boxCount: number;
  /**
   * Dos filas de texels RGBA, con una columna por esquina (ver
   * `cornerTexels`): primero la fila 0 de todas y después la fila 1.
   */
  corners: Float32Array;
  cornerCount: number;
  /** Cuatro por caja: dónde empiezan sus esquinas, cuántas son, su alcance `k` y el sentido de su contorno (`windingOf`). */
  boxInfo: Float32Array;
  /** Cuatro por caja: el rectángulo que la contiene (minX, minY, maxX, maxY). */
  boxBounds: Float32Array;
  /** Cuatro por caja: su color de 0 a 1, con el alfa premultiplicado. */
  boxColors: Float32Array;
  /**
   * Hasta dónde puede llegar el color más allá de las cajas: la unión suave
   * baja la distancia como mucho `k/4` por cada caja que se suma, y el borde
   * suavizado llega medio píxel más allá.
   */
  reach: number;
  /**
   * Por caja, lo que puede pintar su texto (`paintGooeyScene`): su caja y lo
   * que alcanza su parte del puente, recortado al canvas. null si queda fuera.
   */
  boxRects: (PixelRect | null)[];
}

const applyMatrix = (
  [a, b, c, d, e, f]: AffineMatrix,
  { x, y }: Point
): Point => ({ x: a * x + c * y + e, y: b * x + d * y + f });

/** Cuánto agranda la transformación (giro y escala uniforme, sin sesgo). */
const scaleOf = ([a, b, c, d]: AffineMatrix) =>
  Math.sqrt(Math.abs(a * d - b * c));

/** Las esquinas en píxeles: en espejo si el texto está volteado, como su dibujo. */
const cornersInPixels = ({
  corners,
  boxWidth,
  isFlipped,
  toPixels,
}: GooeyBoxInput): OutlineCorner[] => {
  const scale = scaleOf(toPixels);
  return corners.map((corner) => {
    const local = isFlipped ? { x: boxWidth - corner.x, y: corner.y } : corner;
    return { ...applyMatrix(toPixels, local), radius: corner.radius * scale };
  });
};

interface Bounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

/** El contorno sin redondear contiene la caja: su rectángulo también. */
const boundsOf = (points: readonly Point[]): Bounds => ({
  minX: Math.min(...points.map((point) => point.x)),
  minY: Math.min(...points.map((point) => point.y)),
  maxX: Math.max(...points.map((point) => point.x)),
  maxY: Math.max(...points.map((point) => point.y)),
});

/** `bounds` agrandado `margin` por cada lado, en píxeles enteros y dentro del canvas. */
const clippedRect = (
  bounds: Bounds,
  margin: number,
  canvas: Size
): PixelRect | null => {
  const left = Math.max(0, Math.floor(bounds.minX - margin));
  const top = Math.max(0, Math.floor(bounds.minY - margin));
  const right = Math.min(canvas.width, Math.ceil(bounds.maxX + margin));
  const bottom = Math.min(canvas.height, Math.ceil(bounds.maxY + margin));
  if (right <= left || bottom <= top) return null;
  return { x: left, y: top, width: right - left, height: bottom - top };
};

/** Color de 0 a 1 con el alfa premultiplicado, como lo mezcla el shader. */
const premultipliedColor = ({ r, g, b, a }: Rgba) =>
  [(r / 255) * a, (g / 255) * a, (b / 255) * a, a] as const;

/**
 * El sentido en que se recorre un contorno: 1 o -1, el signo de su área
 * (fórmula del cordón). Una esquina convexa gira en ese sentido y una
 * cóncava en el otro: el shader lo necesita para saber de qué lado del arco
 * de una esquina está la caja. Voltear el texto lo invierte.
 */
const windingOf = (corners: readonly Point[]) => {
  const doubleArea = corners.reduce((sum, corner, index) => {
    const next = corners[(index + 1) % corners.length];
    return sum + corner.x * next.y - next.x * corner.y;
  }, 0);
  return Math.sign(doubleArea);
};

interface PixelBox {
  corners: OutlineCorner[];
  bounds: Bounds;
  /** `k` de la unión suave, en píxeles. */
  reach: number;
  winding: number;
  color: Rgba;
}

const toPixelBox = (box: GooeyBoxInput): PixelBox => {
  const corners = cornersInPixels(box);
  return {
    corners,
    bounds: boundsOf(corners),
    reach: GOOEY_REACH_RATIO * box.fontSize * scaleOf(box.toPixels),
    winding: windingOf(corners),
    color: box.color,
  };
};

const directionBetween = (from: Point, to: Point) => {
  const length = Math.hypot(to.x - from.x, to.y - from.y);
  return { x: (to.x - from.x) / length, y: (to.y - from.y) / length, length };
};

/**
 * Los dos texels de cada esquina. Lo que no depende del píxel se calcula
 * aquí, una vez por dibujo, y no en el shader para cada píxel:
 * - fila 0: x, y, radio y largo del lado que sale de la esquina;
 * - fila 1: dirección de ese lado y centro del arco de la esquina.
 *
 * Los lados se cortan en ángulo recto: el centro del arco queda a `radio`
 * de los dos lados, hacia dentro de la curva.
 */
const cornerTexels = (corners: readonly OutlineCorner[]) =>
  corners.map((corner, index) => {
    const previous = corners[(index - 1 + corners.length) % corners.length];
    const next = corners[(index + 1) % corners.length];
    const sideIn = directionBetween(previous, corner);
    const sideOut = directionBetween(corner, next);
    const { radius } = corner;
    return {
      geometry: [corner.x, corner.y, radius, sideOut.length],
      directions: [
        sideOut.x,
        sideOut.y,
        corner.x + radius * (sideOut.x - sideIn.x),
        corner.y + radius * (sideOut.y - sideIn.y),
      ],
    };
  });

/** Copia los datos de las cajas en los arrays que sube el shader. */
const packBoxes = (boxes: readonly PixelBox[]) => {
  const cornerCount = boxes.reduce((sum, box) => sum + box.corners.length, 0);
  const corners = new Float32Array(cornerCount * 8);
  const secondRow = cornerCount * 4;
  const boxInfo = new Float32Array(boxes.length * 4);
  const boxBounds = new Float32Array(boxes.length * 4);
  const boxColors = new Float32Array(boxes.length * 4);
  let start = 0;
  boxes.forEach((box, index) => {
    cornerTexels(box.corners).forEach((texels, offset) => {
      corners.set(texels.geometry, (start + offset) * 4);
      corners.set(texels.directions, secondRow + (start + offset) * 4);
    });
    boxInfo.set([start, box.corners.length, box.reach, box.winding], index * 4);
    const { minX, minY, maxX, maxY } = box.bounds;
    boxBounds.set([minX, minY, maxX, maxY], index * 4);
    boxColors.set(premultipliedColor(box.color), index * 4);
    start += box.corners.length;
  });
  return { corners, cornerCount, boxInfo, boxBounds, boxColors };
};

/**
 * Prepara el dibujo de un grupo de cajas que se funden, en píxeles del
 * canvas `canvas`. Cada caja necesita su contorno (alguna esquina); en la
 * escena van en el mismo orden que `inputs`.
 *
 * null si no hay nada que pintar (ninguna caja, o todas fuera del canvas) o
 * si no cabe en el shader (`MAX_GOOEY_BOXES`, `MAX_GOOEY_CORNERS`).
 */
export const buildGooeyScene = (
  inputs: readonly GooeyBoxInput[],
  canvas: Size
): GooeyScene | null => {
  const boxes = inputs.map(toPixelBox);
  if (boxes.length === 0 || boxes.length > MAX_GOOEY_BOXES) return null;
  const packed = packBoxes(boxes);
  if (packed.cornerCount > MAX_GOOEY_CORNERS) return null;
  const maxReach = Math.max(...boxes.map((box) => box.reach));
  const reach = 0.5 + ((boxes.length - 1) * maxReach) / 4;
  // Un píxel de cada caja solo se pinta si está a menos de `reach` de ella
  // (es la más cercana). Un píxel más: el borde de un píxel a medias.
  const boxRects = boxes.map((box) =>
    clippedRect(box.bounds, reach + 1, canvas)
  );
  if (boxRects.every((rect) => rect === null)) return null;
  return { boxCount: boxes.length, ...packed, reach, boxRects };
};
