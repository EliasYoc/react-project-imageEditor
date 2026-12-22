import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { queuePaint } from "./paintQueue";

describe("queuePaint (vistas previas repartidas en fotogramas)", () => {
  let clock: number;
  let frames: (() => void)[];
  let painted: string[];

  beforeEach(() => {
    clock = 0;
    frames = [];
    painted = [];
    vi.stubGlobal("requestAnimationFrame", (callback: () => void) =>
      frames.push(callback)
    );
    vi.spyOn(performance, "now").mockImplementation(() => clock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  /** Una vista previa que tarda `cost` ms en pintarse. */
  const preview = (name: string, cost: number) => () => {
    painted.push(name);
    clock += cost;
  };

  const nextFrame = () => frames.shift()?.();

  it("junta las baratas en un fotograma y deja las demás para los siguientes, en orden", () => {
    queuePaint(preview("pluma", 1));
    queuePaint(preview("grafito", 50));
    queuePaint(preview("tiza", 1));
    expect(painted).toEqual([]);
    nextFrame();
    expect(painted).toEqual(["pluma", "grafito"]);
    nextFrame();
    expect(painted).toEqual(["pluma", "grafito", "tiza"]);
    // No queda nada: no se piden más fotogramas.
    expect(frames).toHaveLength(0);
  });

  it("lo que se cancela no se pinta", () => {
    const cancel = queuePaint(preview("pluma", 1));
    queuePaint(preview("tiza", 1));
    cancel();
    nextFrame();
    expect(painted).toEqual(["tiza"]);
  });
});
