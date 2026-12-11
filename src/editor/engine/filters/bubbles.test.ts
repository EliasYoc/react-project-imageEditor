import { describe, expect, it } from "vitest";
import type { PhotoFilterSettings } from "../../model/types";
import { placeBubble, placeBubbles } from "./bubbles";
import { MAX_BUBBLES } from "./shaderParams";

const settings = (
  changes: Partial<PhotoFilterSettings["bubbles"]> = {}
): PhotoFilterSettings["bubbles"] => ({
  count: MAX_BUBBLES,
  size: 1,
  speed: 1,
  swaySpeed: 1,
  canFall: false,
  ...changes,
});

/** Una foto vertical en unidades del shader (1200 de ancho). */
const area = { width: 1200, height: 2000 };
const indexes = Array.from({ length: MAX_BUBBLES }, (_, index) => index);
const isGoingUp = (index: number, changes = {}) => {
  const before = placeBubble(index, settings(changes), 4, area);
  const after = placeBubble(index, settings(changes), 4.05, area);
  return after.y < before.y;
};

describe("placeBubble", () => {
  it("cada burbuja entra y sale entera por los bordes, sin cortes en medio", () => {
    for (const index of indexes) {
      for (let seconds = 0; seconds < 30; seconds += 0.37) {
        const { y, radius } = placeBubble(index, settings(), seconds, area);
        expect(y).toBeGreaterThanOrEqual(-radius);
        expect(y).toBeLessThanOrEqual(area.height + radius);
      }
    }
  });

  it("por defecto todas suben; con «Arriba y abajo», unas suben y otras caen", () => {
    // Se miran dos instantes muy juntos: la que en ese rato salió y volvió
    // a entrar por el otro borde no cuenta.
    const notWrapping = (changes: object) =>
      indexes.filter((index) => {
        const before = placeBubble(index, settings(changes), 4, area);
        const after = placeBubble(index, settings(changes), 4.05, area);
        return Math.abs(after.y - before.y) < area.height / 2;
      });
    expect(notWrapping({}).every((index) => isGoingUp(index))).toBe(true);
    const directions = notWrapping({ canFall: true }).map((index) =>
      isGoingUp(index, { canFall: true })
    );
    expect(directions).toContain(true);
    expect(directions).toContain(false);
  });

  it("la velocidad acelera el reloj: al 200 % a los 3 s está donde al 100 % a los 6 s", () => {
    for (const index of indexes) {
      const fast = placeBubble(index, settings({ speed: 2 }), 3, area);
      const normal = placeBubble(index, settings({ speed: 1 }), 6, area);
      expect(fast.x).toBeCloseTo(normal.x, 6);
      expect(fast.y).toBeCloseTo(normal.y, 6);
    }
  });

  it("con el balanceo al 0 % suben rectas; al 100 %, se mueven de lado", () => {
    // Cuánto se mueve de lado entre dos instantes muy juntos (sin contar la
    // que en ese rato volvió a entrar por otro sitio).
    const sideways = (swaySpeed: number) =>
      indexes.flatMap((index) => {
        const before = placeBubble(index, settings({ swaySpeed }), 4, area);
        const after = placeBubble(index, settings({ swaySpeed }), 4.05, area);
        const wrapped = Math.abs(after.y - before.y) > area.height / 2;
        return wrapped ? [] : [Math.abs(after.x - before.x)];
      });
    expect(Math.max(...sideways(0))).toBe(0);
    expect(Math.max(...sideways(1))).toBeGreaterThan(0.5);
  });

  it("el tamaño multiplica el radio de cada una, que siguen siendo distintas", () => {
    const radii = indexes.map(
      (index) => placeBubble(index, settings(), 0, area).radius
    );
    const doubled = indexes.map(
      (index) => placeBubble(index, settings({ size: 2 }), 0, area).radius
    );
    expect(doubled).toEqual(radii.map((radius) => radius * 2));
    expect(new Set(radii).size).toBeGreaterThan(MAX_BUBBLES / 2);
  });
});

describe("placeBubbles", () => {
  it("cambiar la cantidad no mueve las demás burbujas", () => {
    const size = { width: 1080, height: 1920 };
    const few = placeBubbles(settings({ count: 5 }), 7, size);
    const many = placeBubbles(settings({ count: 20 }), 7, size);
    expect(many.slice(0, 5 * 4)).toEqual(few.slice(0, 5 * 4));
    // Las que no hay quedan a 0.
    expect(few.slice(5 * 4).every((value) => value === 0)).toBe(true);
  });
});
