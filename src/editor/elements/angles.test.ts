import { describe, expect, it } from "vitest";
import { gripRotation, normalizeDegrees, snapRotation } from "./angles";

describe("el imán de los ángulos rectos", () => {
  it.each([0, 90, 180, 270])("a 5° o menos de %i° se queda recto", (angle) => {
    for (const tilt of [-5, -2, 0, 3, 5]) {
      expect(snapRotation(angle + tilt)).toBe(normalizeDegrees(angle));
    }
  });

  it("al seguir girando se suelta poco a poco, hasta alcanzar al gesto", () => {
    expect(snapRotation(7)).toBeCloseTo(3);
    expect(snapRotation(-7)).toBeCloseTo(-3);
    expect(snapRotation(15)).toBe(15);
    expect(snapRotation(120)).toBe(120);
  });

  it("en una vuelta entera pasa por todos los ángulos: nunca da un salto ni va hacia atrás", () => {
    const step = 0.1;
    let previous = snapRotation(-180 + step);
    for (let angle = -180 + 2 * step; angle < 180; angle += step) {
      const current = snapRotation(angle);
      const turned = normalizeDegrees(current - previous);
      expect(turned).toBeGreaterThan(-1e-6);
      expect(turned).toBeLessThan(step * 1.51);
      previous = current;
    }
  });

  it.each([0, 1, 3, -8, 40, 87, 179, -178])(
    "agarrar un elemento inclinado %i° no lo mueve",
    (rest) => {
      expect(snapRotation(rest + gripRotation(rest))).toBeCloseTo(rest);
    }
  );
});
