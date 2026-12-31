import { describe, expect, it } from "vitest";
import type { TextAnimation } from "../../model/types";
import {
  entranceFrameAt,
  entranceTiming,
  entranceUnit,
  MAX_MOVING_PIECES,
} from "./entranceTiming";

const animation = (changes: Partial<TextAnimation> = {}): TextAnimation => ({
  isEnabled: true,
  id: "pop",
  speed: "normal",
  unit: null,
  maxSeconds: 4,
  hasGrowingBox: false,
  ...changes,
});

const words = (count: number) =>
  Array.from({ length: count }, (_, index) => `palabra${index}`);

/** Las piezas que más se mueven a la vez, mirando 60 veces por segundo. */
const mostMoving = (timing: ReturnType<typeof entranceTiming>) => {
  let most = 0;
  for (let seconds = 0; seconds <= timing.arrivedAt; seconds += 1 / 60) {
    most = Math.max(most, entranceFrameAt(timing, seconds).progress.length);
  }
  return most;
};

describe("los tiempos de la entrada de un texto", () => {
  it("salen una tras otra, y más seguidas a más velocidad", () => {
    const normal = entranceTiming(words(3), "word", animation());
    expect(normal.starts).toEqual([0, 0.15, 0.3]);
    expect(normal.arrivedAt).toBeCloseTo(0.3 + 0.55);

    const fast = entranceTiming(words(3), "word", animation({ speed: "fast" }));
    expect(fast.arrivedAt).toBeCloseTo(normal.arrivedAt / 1.6);
  });

  it("un texto largo no pasa del máximo ni mueve demasiadas piezas a la vez", () => {
    for (const maxSeconds of [2, 4, null]) {
      for (const speed of ["slow", "normal", "fast"] as const) {
        const timing = entranceTiming(
          words(1500),
          "letter",
          animation({ id: "jump", unit: "letter", speed, maxSeconds })
        );
        expect(timing.arrivedAt).toBeLessThanOrEqual(
          (maxSeconds ?? Infinity) + 0.001
        );
        expect(mostMoving(timing)).toBeLessThanOrEqual(MAX_MOVING_PIECES + 1);
      }
    }
  });

  it("Máquina de escribir no lleva un ritmo fijo, y se para tras un signo", () => {
    const typed = animation({ id: "typewriter" });
    const { starts, arrivedAt, endsAt } = entranceTiming(
      [..."Hola,quetal"],
      "letter",
      typed
    );
    const gaps = starts.slice(1).map((start, index) => start - starts[index]);
    expect(new Set(gaps.map((gap) => gap.toFixed(4))).size).toBeGreaterThan(5);
    expect(Math.max(...gaps)).toBe(gaps[4]);
    // El cursor sigue un poco cuando ya está todo escrito.
    expect(endsAt).toBeGreaterThan(arrivedAt + 1);
  });

  it("dice cuántas han llegado y por dónde van las que están de camino", () => {
    const timing = entranceTiming(words(4), "word", animation());
    expect(entranceFrameAt(timing, 0)).toEqual({
      arrivedCount: 0,
      progress: [],
    });
    const { arrivedCount, progress } = entranceFrameAt(timing, 0.6);
    expect(arrivedCount).toBe(1);
    expect(progress).toHaveLength(3);
    expect(progress[0]).toBeCloseTo(0.45 / 0.55);
    expect(entranceFrameAt(timing, Infinity)).toEqual({
      arrivedCount: 4,
      progress: [],
    });
  });

  it("entra por lo de su animación, salvo que se elija otra cosa", () => {
    expect(entranceUnit(animation(), 20)).toBe("word");
    expect(entranceUnit(animation({ id: "typewriter" }), 2000)).toBe("letter");
    expect(entranceUnit(animation({ unit: "line" }), 20)).toBe("line");
  });

  it("en un texto largo, lo que entra por letras entra por palabras", () => {
    const wave = animation({ id: "wave" });
    expect(entranceUnit(wave, 60)).toBe("letter");
    expect(entranceUnit(wave, 600)).toBe("word");
    // Sin máximo, las letras salen a su ritmo: no se juntan.
    expect(entranceUnit({ ...wave, maxSeconds: null }, 600)).toBe("letter");
    expect(entranceUnit({ ...wave, unit: "letter" }, 600)).toBe("letter");
  });
});
