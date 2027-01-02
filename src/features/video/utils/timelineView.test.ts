import { describe, expect, it } from "vitest";
import { rulerMarks, rulerStep } from "./rulerMarks";
import {
  similarThumbnails,
  thumbnailStep,
  visibleThumbnails,
} from "./thumbnailSlots";
import { initialScale, scaleLimits, secondsAt, xAt } from "./timelineView";

const PHONE = 390;
/** Un móvil con el segundo 30 debajo de la línea. */
const frame = { now: 30, scale: 20, width: PHONE, followsVideo: true };

describe("la escala de la línea de tiempo", () => {
  it("un segundo mide lo mismo en todos los videos, salvo en los cortos", () => {
    expect(initialScale(64, PHONE)).toBe(20);
    expect(initialScale(1200, PHONE)).toBe(20);
    // Ocupa al menos el 60 % del ancho.
    expect(initialScale(2, PHONE) * 2).toBeCloseTo(0.6 * PHONE);
  });

  it("se aleja hasta ver el video entero y se acerca hasta 160 px por segundo, o el doble de entero si es muy corto", () => {
    const { min, max } = scaleLimits(1200, PHONE);
    expect(min * 1200).toBeCloseTo(0.6 * PHONE);
    expect(max).toBe(160);
    expect(scaleLimits(1, PHONE).max).toBeCloseTo(2 * 0.6 * PHONE);
    for (const duration of [0.5, 2, 64, 1200]) {
      const limits = scaleLimits(duration, PHONE);
      const initial = initialScale(duration, PHONE);
      expect(initial).toBeGreaterThanOrEqual(limits.min);
      expect(initial).toBeLessThan(limits.max);
    }
  });

  it("lo que hay en el centro es el segundo de ahora, y de píxeles a segundos se vuelve al mismo", () => {
    expect(xAt(frame, 30)).toBe(195);
    expect(xAt(frame, 32)).toBe(235);
    expect(secondsAt(frame, 195)).toBe(30);
    expect(secondsAt(frame, xAt(frame, 41.5))).toBeCloseTo(41.5);
  });
});

describe("los segundos de encima", () => {
  it("van cada más segundos cuanto menos mide cada uno, sin amontonarse", () => {
    expect(rulerStep(117)).toBe(0.5);
    expect(rulerStep(60)).toBe(1);
    expect(rulerStep(20)).toBe(3);
    expect(rulerStep(2)).toBe(30);
    expect(rulerStep(0.01)).toBe(600);
  });

  it("se cuentan desde el principio del trozo y solo salen los que se ven", () => {
    const marks = rulerMarks({ ...frame, now: 12 }, 10, 6);
    expect(marks.map(({ seconds }) => seconds)).toEqual([0, 3, 6]);
    expect(marks[0].x).toBe(155);
    expect(marks[0].dotX).toBe(185);
    expect(rulerMarks(frame, 0, 600).map(({ seconds }) => seconds)).toEqual([
      18, 21, 24, 27, 30, 33, 36, 39, 42,
    ]);
  });
});

describe("las miniaturas", () => {
  it("con una escala parecida son las mismas: no se leen otra vez", () => {
    expect(thumbnailStep(20)).toBe(2);
    expect(thumbnailStep(37)).toBe(2);
    expect(thumbnailStep(39)).toBe(1);
    expect(thumbnailStep(160)).toBe(0.25);
  });

  it("mientras se lee una, hace de ella la que enseña lo mismo en otra escala", () => {
    const slots = similarThumbnails({ start: 30, end: 32 }, 20, 33);
    expect(slots.slice(0, 2)).toEqual([
      { start: 28, end: 32 },
      { start: 30, end: 31 },
    ]);
    // La clave es la misma con la que se guardó: sin pasar del final.
    expect(slots).toContainEqual({ start: 24, end: 32 });
    expect(similarThumbnails({ start: 32, end: 33 }, 20, 33)[0]).toEqual({
      start: 32,
      end: 33,
    });
  });

  it("solo las que se ven y media pantalla más a cada lado, desde el segundo 0 del video", () => {
    const slots = visibleThumbnails(frame, { start: 0, end: 64, duration: 64 });
    expect(slots[0]).toEqual({ start: 10, end: 12 });
    expect(slots.at(-1)).toEqual({ start: 48, end: 50 });
  });

  it("recortar no las cambia: la primera y la última salen cortadas", () => {
    const range = { start: 27, end: 33, duration: 33.5 };
    expect(visibleThumbnails(frame, range)).toEqual([
      { start: 26, end: 28 },
      { start: 28, end: 30 },
      { start: 30, end: 32 },
      // El tramo no pasa del final del video.
      { start: 32, end: 33.5 },
    ]);
  });
});
