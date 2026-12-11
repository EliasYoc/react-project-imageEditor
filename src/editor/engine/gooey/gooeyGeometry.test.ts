import { describe, expect, it } from "vitest";
import type { OutlineCorner } from "../../../lib/textLineBackground/lineBackgroundOutline";
import {
  GOOEY_REACH_RATIO,
  MAX_GOOEY_CORNERS,
  buildGooeyScene,
  type AffineMatrix,
  type GooeyBoxInput,
  type GooeyScene,
} from "./gooeyGeometry";

const IDENTITY: AffineMatrix = [1, 0, 0, 1, 0, 0];
const CANVAS = { width: 1000, height: 1000 };

/** Un rectángulo de 100 × 50 con esquinas de radio 10. */
const RECTANGLE: OutlineCorner[] = [
  { x: 0, y: 0, radius: 10 },
  { x: 100, y: 0, radius: 10 },
  { x: 100, y: 50, radius: 10 },
  { x: 0, y: 50, radius: 10 },
];

const box = (extra: Partial<GooeyBoxInput> = {}): GooeyBoxInput => ({
  corners: RECTANGLE,
  boxWidth: 100,
  isFlipped: false,
  toPixels: IDENTITY,
  fontSize: 20,
  color: { r: 255, g: 0, b: 0, a: 1 },
  ...extra,
});

/** Las esquinas de la escena, como [x, y, radio] (de la fila 0 de sus texels). */
const cornersOf = ({ corners, cornerCount }: GooeyScene) =>
  Array.from({ length: cornerCount }, (_, index) =>
    Array.from(corners.subarray(index * 4, index * 4 + 3))
  );

/** La fila 1 de los texels de una esquina: dirección del lado que sale y centro del arco. */
const directionsOf = ({ corners, cornerCount }: GooeyScene, index: number) =>
  Array.from(
    corners.subarray((cornerCount + index) * 4, (cornerCount + index + 1) * 4)
  );

describe("buildGooeyScene", () => {
  it("pasa las esquinas a píxeles con giro, escala y posición", () => {
    // 90° en el sentido de las agujas del reloj (y hacia abajo), ×2, en (300, 200).
    const scene = buildGooeyScene(
      [box({ toPixels: [0, 2, -2, 0, 300, 200] })],
      CANVAS
    );
    expect(cornersOf(scene!)).toEqual([
      [300, 200, 20],
      [300, 400, 20],
      [200, 400, 20],
      [200, 200, 20],
    ]);
    expect(Array.from(scene!.boxBounds)).toEqual([200, 200, 300, 400]);
    // La primera esquina: su lado baja 200 px y el centro de su arco queda
    // 20 px hacia dentro de cada lado.
    expect(directionsOf(scene!, 0)).toEqual([0, 1, 280, 220]);
    expect(scene!.corners[3]).toBe(200);
    // El alcance crece con la escala, como el tamaño de letra que se ve.
    expect(scene!.boxInfo[2]).toBe(GOOEY_REACH_RATIO * 20 * 2);
  });

  it("voltea el contorno dentro de su caja", () => {
    const steps: OutlineCorner[] = [
      { x: 0, y: 0, radius: 0 },
      { x: 60, y: 0, radius: 0 },
      { x: 60, y: 10, radius: 0 },
      { x: 0, y: 10, radius: 0 },
    ];
    const scene = buildGooeyScene(
      [box({ corners: steps, boxWidth: 100, isFlipped: true })],
      CANVAS
    );
    expect(cornersOf(scene!).map(([x]) => x)).toEqual([100, 40, 40, 100]);
    // El espejo invierte el sentido del contorno: el shader lo usa para
    // saber de qué lado de cada arco está la caja.
    const unflipped = buildGooeyScene([box({ corners: steps })], CANVAS);
    expect(unflipped!.boxInfo[3]).toBe(1);
    expect(scene!.boxInfo[3]).toBe(-1);
  });

  it("cada caja sabe dónde empiezan sus esquinas, y su color va premultiplicado", () => {
    const scene = buildGooeyScene(
      [
        box(),
        box({
          toPixels: [1, 0, 0, 1, 200, 0],
          color: { r: 0, g: 0, b: 255, a: 0.5 },
        }),
      ],
      CANVAS
    );
    expect(scene!.boxCount).toBe(2);
    expect(scene!.cornerCount).toBe(8);
    expect(Array.from(scene!.boxInfo.subarray(4, 6))).toEqual([4, 4]);
    expect(Array.from(scene!.boxColors.subarray(4))).toEqual([0, 0, 0.5, 0.5]);
  });

  it("cada caja pinta su caja y lo que puede alcanzar su puente, recortado al canvas", () => {
    expect(GOOEY_REACH_RATIO).toBe(1);
    const scene = buildGooeyScene(
      [
        // Debajo de la segunda, a 30 px: se acercan (k = 20 y k = 40).
        box({ toPixels: [1, 0, 0, 1, 10, 80] }),
        box({ fontSize: 40 }),
        // Fuera del canvas.
        box({ toPixels: [1, 0, 0, 1, 5000, 0] }),
        // Lejos de las demás.
        box({ toPixels: [1, 0, 0, 1, 600, 0] }),
      ],
      CANVAS
    );
    // El borde suave (medio píxel), más un cuarto de su alcance por cada
    // caja que puede acercarla.
    expect(Array.from(scene!.boxReaches)).toEqual([
      0.5 + 20 / 4,
      0.5 + 40 / 4,
      0.5,
      0.5,
    ]);
    // Agrandados su alcance y un píxel más, en píxeles enteros.
    expect(scene!.boxRects).toEqual([
      { x: 3, y: 73, width: 114, height: 64 },
      { x: 0, y: 0, width: 112, height: 62 },
      null,
      { x: 598, y: 0, width: 104, height: 52 },
    ]);
  });

  it("a media resolución, la misma figura en la mitad de píxeles, recortada a la mitad del canvas", () => {
    const boxes = [
      box({ toPixels: [1, 0, 0, 1, 10, 80] }),
      box({ fontSize: 40 }),
      // Se sale por la derecha del canvas.
      box({ toPixels: [1, 0, 0, 1, 960, 500] }),
    ];
    const full = buildGooeyScene(boxes, CANVAS);
    const half = buildGooeyScene(boxes, CANVAS, 0.5);
    expect(full!.resolution).toBe(1);
    expect(half!.resolution).toBe(0.5);
    // Esquinas, radios y alcances, a la mitad: la figura no cambia.
    expect(Array.from(half!.corners)).toEqual(
      Array.from(full!.corners).map((value, index) =>
        // La dirección de cada lado (fila 1, x e y) no cambia; lo demás son
        // posiciones y largos.
        index >= half!.cornerCount * 4 && index % 4 < 2 ? value : value / 2
      )
    );
    expect(half!.boxInfo[2]).toBe(full!.boxInfo[2] / 2);
    expect(Array.from(half!.boxBounds)).toEqual(
      Array.from(full!.boxBounds).map((value) => value / 2)
    );
    // El borde suave sigue siendo de medio píxel (de la escena).
    expect(Array.from(half!.boxReaches)).toEqual([
      0.5 + 10 / 4,
      0.5 + 20 / 4,
      0.5,
    ]);
    expect(half!.boxRects).toEqual([
      { x: 1, y: 36, width: 58, height: 33 },
      { x: 0, y: 0, width: 57, height: 32 },
      // El canvas de la escena mide 500 × 500.
      { x: 478, y: 248, width: 22, height: 29 },
    ]);
  });

  it("sin nada que pintar o con demasiadas esquinas, null", () => {
    expect(buildGooeyScene([], CANVAS)).toBeNull();
    expect(
      buildGooeyScene([box({ toPixels: [1, 0, 0, 1, 5000, 0] })], CANVAS)
    ).toBeNull();
    const many = Array.from(
      { length: MAX_GOOEY_CORNERS / RECTANGLE.length + 1 },
      () => box()
    );
    expect(buildGooeyScene(many, CANVAS)).toBeNull();
  });
});
