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
    // De noche, Tarjeta lleva la luna: el giro del sol no la repinta.
    const night = time("card", true, 22);
    expect(timeMotionKey(night, 0)).toBe(timeMotionKey(night, 0.01));
    // El neón no parpadea fuera de sus momentos.
    const neon = time("neon", true);
    expect(timeMotionKey(neon, 0.1)).toBe(timeMotionKey(neon, 1.5));
    expect(timeMotionKey(neon, 0.1)).not.toBe(timeMotionKey(neon, 0.8));
  });
});
