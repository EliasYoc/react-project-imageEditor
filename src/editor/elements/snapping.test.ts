import { describe, expect, it } from "vitest";
import { gripOffset, snapToDocument } from "./snapping";

const doc = { width: 400, height: 100 };
const magnet = { hold: 4, reach: 16 };

/** Dónde queda el lado izquierdo de una caja que el dedo lleva a `x`. */
const snapX = (x: number, width = 80, canSnapToEdges = true) => {
  const box = { x, y: 30, width, height: 10 };
  const { dx, vertical } = snapToDocument(box, doc, magnet, canSnapToEdges);
  return { x: x + dx, vertical };
};

describe("snapToDocument", () => {
  it("a pocos píxeles del borde, la caja se queda en él, con su guía", () => {
    expect(snapX(3)).toEqual({ x: 0, vertical: [0] });
    expect(snapX(-4)).toEqual({ x: 0, vertical: [0] });
  });

  it("al alejarse se suelta poco a poco, sin guía, hasta alcanzar al dedo", () => {
    expect(snapX(7)).toEqual({ x: 4, vertical: [] });
    expect(snapX(10)).toEqual({ x: 8, vertical: [] });
    expect(snapX(16)).toEqual({ x: 16, vertical: [] });
    expect(snapX(30)).toEqual({ x: 30, vertical: [] });
  });

  // La de 395 casi llena el documento: sus líneas quedan a 2,5 px.
  it.each([20, 80, 395])(
    "una caja de %i px puede quedar en cualquier sitio: nunca da un salto ni va hacia atrás",
    (width) => {
      const step = 0.05;
      let previous = snapX(-60, width).x;
      for (let x = -60 + step; x < 400; x += step) {
        const current = snapX(x, width).x;
        expect(current - previous).toBeGreaterThan(-1e-6);
        expect(current - previous).toBeLessThan(step * 2.01);
        previous = current;
      }
    }
  );

  it("sin los bordes, la caja junto al borde no se mueve, y en el centro sí", () => {
    expect(snapX(3, 80, false)).toEqual({ x: 3, vertical: [] });
    expect(snapX(162, 80, false)).toEqual({ x: 160, vertical: [200] });
  });

  it.each([0, 1, 5, 12, 16, 40, 155, 160, 163])(
    "agarrar una caja que descansa en %i no la mueve, y luego sigue al dedo",
    (rest) => {
      const box = { x: rest, y: 30, width: 80, height: 10 };
      const grip = gripOffset(box, doc, magnet).x;
      expect(snapX(rest + grip).x).toBeCloseTo(rest);
      // Lejos de las líneas, el dedo le saca como mucho lo que sujeta el imán.
      expect(Math.abs(grip)).toBeLessThanOrEqual(magnet.hold);
    }
  );

  it("cada eje va por su lado: el borde izquierdo a uno y el de abajo al otro", () => {
    const box = { x: 3, y: 45, width: 80, height: 52 };
    expect(snapToDocument(box, doc, magnet)).toEqual({
      dx: -3,
      dy: 3,
      vertical: [0],
      horizontal: [100],
    });
  });
});
