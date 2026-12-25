import { isToastMoving, restingToastFrame, toastFrameAt } from "./toastFrames";
import { toastTiming } from "./toastTiming";

const timingOf = (overrides: Partial<Parameters<typeof toastTiming>[0]> = {}) =>
  toastTiming({
    description: "Tus cambios se guardaron.",
    isLoading: false,
    loadingSeconds: 3,
    staySeconds: 8,
    ...overrides,
  });

describe("toastTiming", () => {
  it("con descripción: entra en 0,9 s, se queda y sale en 0,7 s", () => {
    const timing = timingOf();
    expect(timing.entry).toBeCloseTo(0.9);
    expect(timing.restAt).toBeCloseTo(0.9);
    expect(timing.exit).toBeCloseTo(0.7);
    expect(timing.total).toBeCloseTo(9.6);
  });

  it("sin descripción solo aparece y se va: 0,4 s y 0,3 s", () => {
    const timing = timingOf({ description: "  ", staySeconds: 5 });
    expect(timing.hasBody).toBe(false);
    expect(timing.entry).toBeCloseTo(0.4);
    expect(timing.exit).toBeCloseTo(0.3);
    expect(timing.total).toBeCloseTo(5.7);
  });

  it("empezando a cargar, el círculo gira antes de cambiar al mensaje", () => {
    const timing = timingOf({ isLoading: true, loadingSeconds: 3 });
    expect(timing.loading).toBe(3);
    expect(timing.restAt).toBeCloseTo(3.9);
    expect(timing.total).toBeCloseTo(3.9 + 8 + 0.7);
  });

  it("cargando y sin descripción, igual tarda en cambiar al mensaje", () => {
    const timing = timingOf({ description: "", isLoading: true });
    expect(timing.change).toBeCloseTo(0.5);
    expect(timing.exit).toBeCloseTo(0.3);
  });
});

describe("toastFrameAt", () => {
  it("no se ve antes de empezar ni al terminar", () => {
    const timing = timingOf();
    expect(toastFrameAt(-0.1, timing).isVisible).toBe(false);
    expect(toastFrameAt(timing.total, timing).isVisible).toBe(false);
  });

  it("quieta, está abierta del todo y con el mensaje", () => {
    const frame = restingToastFrame(timingOf());
    expect(frame).toMatchObject({
      isVisible: true,
      scale: 1,
      opacity: 1,
      slide: 0,
      openWidth: 1,
      openHeight: 1,
      contentOpacity: 1,
      morph: 1,
    });
  });

  it("mientras carga, la caja está cerrada y se ve «cargando»", () => {
    const timing = timingOf({ isLoading: true, loadingSeconds: 3 });
    const frame = toastFrameAt(2, timing);
    expect(frame.morph).toBe(0);
    expect(frame.openHeight).toBe(0);
    expect(frame.contentOpacity).toBe(0);
  });

  it("al final de la salida ya casi no se ve", () => {
    const timing = timingOf();
    expect(toastFrameAt(timing.total - 0.001, timing).opacity).toBeLessThan(
      0.01
    );
  });
});

describe("isToastMoving", () => {
  it("se mueve al entrar, al cargar y al salir, pero no quieta", () => {
    const timing = timingOf({ isLoading: true, loadingSeconds: 2 });
    expect(isToastMoving(0.1, timing)).toBe(true);
    expect(isToastMoving(1.5, timing)).toBe(true);
    expect(isToastMoving(timing.restAt + 1, timing)).toBe(false);
    expect(isToastMoving(timing.total - 0.1, timing)).toBe(true);
    expect(isToastMoving(timing.total + 1, timing)).toBe(false);
  });
});
