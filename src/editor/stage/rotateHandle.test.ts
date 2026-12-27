import { describe, expect, it } from "vitest";
import { fitRotateHandle } from "./rotateHandle";

const radians = (degrees: number) => (degrees * Math.PI) / 180;

/** Un marco de 200 × 100 con el centro en (300, 200), girado `degrees`. */
const boxAt = (degrees: number) => {
  const angle = radians(degrees);
  return {
    x: 300 - 100 * Math.cos(angle) + 50 * Math.sin(angle),
    y: 200 - 100 * Math.sin(angle) - 50 * Math.cos(angle),
    width: 200,
    height: 100,
    rotation: angle,
  };
};

const expectSameBox = (
  box: ReturnType<typeof boxAt>,
  expected: ReturnType<typeof boxAt>
) => {
  for (const key of ["x", "y", "width", "height", "rotation"] as const) {
    expect(box[key]).toBeCloseTo(expected[key]);
  }
};

describe("fitRotateHandle", () => {
  it("atrae el marco hacia el ángulo recto sin mover su centro", () => {
    expectSameBox(fitRotateHandle(boxAt(4), 0), boxAt(0));
    expectSameBox(fitRotateHandle(boxAt(97), 0), boxAt(93));
    expectSameBox(fitRotateHandle(boxAt(40), 0), boxAt(40));
  });

  it("con Mayús (de 15 en 15 grados), el marco va justo a ese ángulo", () => {
    expectSameBox(fitRotateHandle(boxAt(15), 4), boxAt(15));
  });
});
