import type { OutlineCorner } from "../../../lib/textLineBackground/lineBackgroundOutline";
import {
  MAX_GOOEY_TEXTS,
  type Point,
  type Rgba,
  type Size,
} from "../../model/types";

/**
 * Alcance de la atracción entre dos cajas (`k` de la unión suave), respecto
 * al tamaño de letra con que se ve el texto. El puente aparece cuando el
 * hueco entre las cajas es menor que la mitad: con 1, media letra.
 */
export const GOOEY_REACH_RATIO = 1;

/**
 * Cajas que funde como mucho el shader (las recorre en bucles de tamaño
 * fijo): una por texto con el efecto, con el máximo de un ordenador (el
 * mayor).
 */
export const MAX_GOOEY_BOXES = MAX_GOOEY_TEXTS.desktop;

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

/**
 * Lo que necesita el shader para pintar un grupo, en píxeles de la escena:
 * los del canvas multiplicados por `resolution`.
 */
export interface GooeyScene {
  /**
   * Píxeles de la escena por cada píxel del canvas: 1, o menos para
   * calcularla más barata (ver `paintGooeyScene`, que la estira al copiarla).
   */
  resolution: number;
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
   * Uno por caja: hasta dónde puede llegar su parte de la figura (los píxeles
   * en los que es la caja más cercana) más allá de su rectángulo. Ver
   * `reachesOf`.
   */
  boxReaches: Float32Array;
  /**
   * Por caja, lo que puede pintar su texto (`paintGooeyScene`): su
   * rectángulo agrandado su alcance, recortado al canvas (con `resolution`,
   * en píxeles de la escena). null si queda fuera.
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

/** Distancia entre dos rectángulos: 0 si se tocan o se pisan. */
const distanceBetween = (a: Bounds, b: Bounds) =>
  Math.hypot(
    Math.max(0, a.minX - b.maxX, b.minX - a.maxX),
    Math.max(0, a.minY - b.maxY, b.minY - a.maxY)
  );

/**
 * Hasta dónde puede llegar la parte de cada caja más allá de su rectángulo.
 * Un píxel de la parte de la caja i se pinta si su distancia a ella, menos
 * lo que la acercan las demás, es menor que medio píxel (el borde suave).
 * Cada caja j la acerca como mucho `k/4` (la unión suave), y solo si está a
 * menos de `k` más que la caja i: entonces el rectángulo de j está a menos de
 * `2·alcance + k` del de i.
 *
 * Se parte de lo más que podría llegar (todas las demás cajas cerca) y se
 * cuentan los vecinos a esa distancia, que dan un alcance menor; se repite
 * hasta que no baja. Lejos de las demás, una caja solo llega medio píxel más
 * allá: su texto recorta y copia poco más que su caja.
 */
const reachesOf = (boxes: readonly PixelBox[]) =>
  boxes.map((box, index) => {
    const attraction = box.reach / 4;
    let reach = 0.5 + (boxes.length - 1) * attraction;
    for (;;) {
      const neighbors = boxes.filter(
        (other, otherIndex) =>
          otherIndex !== index &&
          distanceBetween(box.bounds, other.bounds) < 2 * reach + box.reach
      ).length;
      const tighter = 0.5 + neighbors * attraction;
      if (tighter >= reach) return reach;
      reach = tighter;
    }
  });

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

/** `box` con su paso a píxeles del canvas multiplicado por `resolution`. */
const scaledBox = (box: GooeyBoxInput, resolution: number): GooeyBoxInput => {
  const [a, b, c, d, e, f] = box.toPixels;
  return {
    ...box,
    toPixels: [
      a * resolution,
      b * resolution,
      c * resolution,
      d * resolution,
      e * resolution,
      f * resolution,
    ],
  };
};

/**
 * Prepara el dibujo de un grupo de cajas que se funden, en el canvas
 * `canvas` (cada caja trae su paso a píxeles de ese canvas). Cada caja
 * necesita su contorno (alguna esquina); en la escena van en el mismo orden
 * que `inputs`.
 *
 * Con `resolution` menor que 1, la escena se calcula en menos píxeles (con
 * 0,5, la mitad de ancho y de alto): la misma figura, con el borde menos
 * nítido.
 *
 * null si no hay nada que pintar (ninguna caja, o todas fuera del canvas) o
 * si no cabe en el shader (`MAX_GOOEY_BOXES`, `MAX_GOOEY_CORNERS`).
 */
export const buildGooeyScene = (
  inputs: readonly GooeyBoxInput[],
  canvas: Size,
  resolution = 1
): GooeyScene | null => {
  const boxes = inputs.map((input) => toPixelBox(scaledBox(input, resolution)));
  if (boxes.length === 0 || boxes.length > MAX_GOOEY_BOXES) return null;
  const packed = packBoxes(boxes);
  if (packed.cornerCount > MAX_GOOEY_CORNERS) return null;
  const reaches = reachesOf(boxes);
  const sceneSize = {
    width: Math.ceil(canvas.width * resolution),
    height: Math.ceil(canvas.height * resolution),
  };
  // Un píxel más: el borde de un píxel a medias.
  const boxRects = boxes.map((box, index) =>
    clippedRect(box.bounds, reaches[index] + 1, sceneSize)
  );
  if (boxRects.every((rect) => rect === null)) return null;
  return {
    resolution,
    boxCount: boxes.length,
    ...packed,
    boxReaches: Float32Array.from(reaches),
    boxRects,
  };
};
