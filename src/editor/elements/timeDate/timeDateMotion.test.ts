import { describe, expect, it } from "vitest";
import { createTimeElement } from "../../model/factories";
import type { TimeDesign } from "../../model/types";
import { timeMotion, timeMotionKey } from "./timeDateMotion";

const time = (design: TimeDesign, isAnimated: boolean, hour = 21) => ({
  ...createTimeElement({
    id: "t",
    zIndex: 1,
    x: 0,
    y: 0,
    scale: 1,
    design,
    color: 0,
    hour,
    minute: 41,
    isTwelveHour: true,
  }),
  isAnimated,
});

describe("el movimiento de la hora", () => {
  it("«Quieto» está siempre en su momento fijo", () => {
    const still = time("hands", false);
    expect(timeMotion(still, 0)).toEqual(timeMotion(still, 37.4));
    expect(timeMotion(still, 12).colonAlpha).toBe(1);
    expect(timeMotion(still, 12).secondAngle).toBe(48);
    expect(timeMotion(still, 12).breathScale).toBe(1);
  });

  it("Grande respira cada 2 s, con el pico al encenderse los dos puntos", () => {
    const big = time("big", true);
    expect(timeMotion(big, 0).breathScale).toBeCloseTo(1);
    expect(timeMotion(big, 1).breathScale).toBeCloseTo(1.03);
    expect(timeMotion(big, 1).colonAlpha).toBe(1);
    expect(timeMotion(big, 2).breathScale).toBeCloseTo(1);
  });

  it("el tubo de neón se apaga al parpadear, y la luna se apaga y se mece", () => {
    const neon = time("neon", true);
    expect(timeMotion(neon, 0.4).isNeonLit).toBe(false);
    expect(timeMotion(neon, 1.2).isNeonLit).toBe(true);
    const night = time("card", true, 22);
    expect(timeMotion(night, 3).moonAlpha).toBeCloseTo(0.25);
    expect(timeMotion(night, 1.5).moonAngle).toBeCloseTo(14);
  });

  it("los dos puntos parpadean una vez por segundo y el segundero da la vuelta en 60 s", () => {
    const moving = time("hands", true);
    expect(timeMotion(moving, 3.2).colonAlpha).toBe(1);
    expect(timeMotion(moving, 3.7).colonAlpha).toBeLessThan(1);
    expect(timeMotion(moving, 0).secondAngle).toBe(48);
    expect(timeMotion(moving, 15).secondAngle).toBe(48 + 90);
  });

  it("la clave solo cambia cuando cambia lo que se ve", () => {
    const blinking = time("pill", true);
    expect(timeMotionKey(blinking, 3.1)).toBe(timeMotionKey(blinking, 3.4));
    expect(timeMotionKey(blinking, 3.1)).not.toBe(timeMotionKey(blinking, 3.6));
    // Tarjeta repinta con los dos puntos y con lo que se mueve su icono.
    const night = time("card", true, 22);
    expect(timeMotionKey(night, 0.1)).not.toBe(timeMotionKey(night, 0.6));
    expect(timeMotionKey(night, 0.1)).not.toBe(timeMotionKey(night, 0.4));
    // El neón no parpadea fuera de sus momentos.
    const neon = time("neon", true);
    expect(timeMotionKey(neon, 0.1)).toBe(timeMotionKey(neon, 1.5));
    expect(timeMotionKey(neon, 0.1)).not.toBe(timeMotionKey(neon, 0.4));
  });
});
