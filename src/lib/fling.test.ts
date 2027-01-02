import { describe, expect, it } from "vitest";
import { addFingerMove, flingDistance, flingProgress } from "./fling";

/** El dedo avanzando 10 px cada 10 ms. */
const fastMoves = [0, 10, 20, 30].reduce<{ time: number; x: number }[]>(
  (moves, time) => addFingerMove(moves, { time, x: time }),
  []
);

describe("lanzar algo que se arrastra", () => {
  it("sigue en la dirección del dedo, más lejos cuanto más rápido iba", () => {
    expect(flingDistance(fastMoves, 32)).toBeCloseTo(325);
    const slower = fastMoves.map(({ time, x }) => ({ time, x: -x / 2 }));
    expect(flingDistance(slower, 32)).toBeCloseTo(-162.5);
  });

  it("con el dedo ya parado, o casi, se queda donde está", () => {
    expect(flingDistance(fastMoves, 200)).toBe(0);
    expect(flingDistance([{ time: 0, x: 5 }], 1)).toBe(0);
    const slow = fastMoves.map(({ time, x }) => ({ time, x: x / 20 }));
    expect(flingDistance(slow, 32)).toBe(0);
  });

  it("solo cuentan los últimos movimientos: antes pudo ir hacia el otro lado", () => {
    const moves = addFingerMove(fastMoves, { time: 300, x: 0 });
    expect(moves).toEqual([{ time: 300, x: 0 }]);
  });

  it("frena poco a poco hasta llegar del todo", () => {
    expect(flingProgress(0)).toBe(0);
    expect(flingProgress(325)).toBeCloseTo(0.632, 3);
    expect(flingProgress(3000)).toBe(1);
  });
});
