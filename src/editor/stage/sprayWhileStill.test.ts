import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { StrokePoint } from "../model/types";
import { SPRAY_INTERVAL_MS, sprayWhileStill } from "./sprayWhileStill";

describe("sprayWhileStill (un aerosol suelta pintura quieto)", () => {
  let pointer: StrokePoint;
  const spray = vi.fn();
  const start = () =>
    sprayWhileStill({ getPointer: () => pointer, spacing: 10, spray });
  const wait = (intervals: number) =>
    vi.advanceTimersByTime(SPRAY_INTERVAL_MS * intervals);

  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(document, "hasFocus").mockReturnValue(true);
    spray.mockReset();
    pointer = { x: 50, y: 50, pressure: 0.5 };
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("quieto o casi, suelta pintura cada intervalo, donde está el puntero", () => {
    const stop = start();
    wait(2);
    pointer = { x: 54, y: 53, pressure: 0.8 };
    wait(1);
    expect(spray).toHaveBeenCalledTimes(3);
    expect(spray).toHaveBeenLastCalledWith(pointer);
    stop();
    wait(5);
    expect(spray).toHaveBeenCalledTimes(3);
  });

  it("si avanza lo de un sello o más, no: ya los deja por el camino", () => {
    const stop = start();
    pointer = { ...pointer, x: 60 };
    wait(1);
    expect(spray).not.toHaveBeenCalled();
    wait(1);
    expect(spray).toHaveBeenCalledTimes(1);
    stop();
  });

  it("sin el foco de la ventana, no pinta", () => {
    vi.mocked(document.hasFocus).mockReturnValue(false);
    const stop = start();
    wait(3);
    expect(spray).not.toHaveBeenCalled();
    stop();
  });
});
