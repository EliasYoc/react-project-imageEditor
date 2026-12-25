import {
  activeSlotAt,
  overflowingSlots,
  pushLaterOnes,
  roomToGrow,
  startAfterLast,
  startRange,
  type ToastSlot,
} from "./toastSequence";

/** Dos notificaciones en un audio de 30 s: de 0 a 9,6 y de 14 a 20,6. */
const twoSlots: ToastSlot[] = [
  { start: 0, duration: 9.6 },
  { start: 14, duration: 6.6 },
];

describe("startRange", () => {
  it("con límite, deja sitio para ella y las de después", () => {
    expect(startRange(twoSlots, 0, 30, 10).min).toBe(0);
    expect(startRange(twoSlots, 0, 30, 10).max).toBeCloseTo(13.8);
    expect(startRange(twoSlots, 1, 30, 10).min).toBeCloseTo(9.6);
    expect(startRange(twoSlots, 1, 30, 10).max).toBeCloseTo(23.4);
  });

  it("sin límite, puede esperar hasta `maxWait` tras la anterior", () => {
    expect(startRange(twoSlots, 1, null, 10)).toEqual({ min: 9.6, max: 19.6 });
  });

  it("si no queda sitio, no da un máximo menor que el mínimo", () => {
    const range = startRange(twoSlots, 1, 12, 10);
    expect(range.max).toBe(range.min);
  });
});

describe("roomToGrow", () => {
  it("lo que queda hasta el límite si se empujan las de después", () => {
    expect(roomToGrow(twoSlots, 0, 30)).toBeCloseTo(13.8);
    expect(roomToGrow(twoSlots, 1, 30)).toBeCloseTo(9.4);
  });

  it("sin límite puede crecer sin fin", () => {
    expect(roomToGrow(twoSlots, 0, null)).toBe(Infinity);
  });
});

describe("pushLaterOnes", () => {
  it("empuja solo a las que se cruzarían", () => {
    const slots: ToastSlot[] = [
      { start: 0, duration: 10 },
      { start: 8, duration: 5 },
      { start: 20, duration: 5 },
    ];
    expect(pushLaterOnes(slots, 0)).toEqual([0, 10, 20]);
  });

  it("empuja en cadena", () => {
    const slots: ToastSlot[] = [
      { start: 0, duration: 10 },
      { start: 8, duration: 5 },
      { start: 12, duration: 5 },
    ];
    expect(pushLaterOnes(slots, 0)).toEqual([0, 10, 15]);
  });

  it("no mueve las de antes de la que cambió", () => {
    const slots: ToastSlot[] = [
      { start: 0, duration: 10 },
      { start: 5, duration: 5 },
    ];
    expect(pushLaterOnes(slots, 1)).toEqual([0, 5]);
  });
});

describe("activeSlotAt", () => {
  it("la que se ve en cada momento, o ninguna en el hueco", () => {
    expect(activeSlotAt(twoSlots, 3)).toBe(0);
    expect(activeSlotAt(twoSlots, 12)).toBe(-1);
    expect(activeSlotAt(twoSlots, 14)).toBe(1);
    expect(activeSlotAt(twoSlots, 20.6)).toBe(-1);
  });
});

describe("overflowingSlots", () => {
  it("las que no caben enteras en el límite", () => {
    expect(overflowingSlots(twoSlots, 30)).toEqual([]);
    expect(overflowingSlots(twoSlots, 15)).toEqual([1]);
    expect(overflowingSlots(twoSlots, null)).toEqual([]);
  });
});

describe("startAfterLast", () => {
  it("la primera empieza en el segundo 0", () => {
    expect(startAfterLast([], 6.6, 30, 1)).toBe(0);
  });

  it("deja el hueco detrás de la última si cabe", () => {
    expect(startAfterLast(twoSlots, 6.6, 30, 1)).toBeCloseTo(21.6);
    expect(startAfterLast(twoSlots, 6.6, null, 1)).toBeCloseTo(21.6);
  });

  it("sin sitio para el hueco, empieza justo al terminar la última", () => {
    expect(startAfterLast(twoSlots, 6.6, 27.4, 1)).toBeCloseTo(20.8);
    expect(startAfterLast(twoSlots, 6.6, 27.2, 1)).toBeCloseTo(20.6);
  });

  it("null si no cabe", () => {
    expect(startAfterLast(twoSlots, 6.6, 25, 1)).toBeNull();
  });
});
