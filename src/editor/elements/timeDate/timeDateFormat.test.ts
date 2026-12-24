import { describe, expect, it } from "vitest";
import {
  WEEKDAY_LETTERS,
  alarmHourDigits,
  greetingFor,
  handAngles,
  hourText,
  isDaytime,
  monthGrid,
  paddedHourText,
  periodText,
  pillDateText,
  dateOf,
  twelveHourOf,
  weekDays,
} from "./timeDateFormat";

const time = (hour: number, isTwelveHour: boolean) => ({
  hour,
  minute: 5,
  isTwelveHour,
});

describe("la hora", () => {
  it("en 12 h, la medianoche y el mediodía son las 12, con a. m. y p. m.", () => {
    expect([0, 1, 11, 12, 13, 23].map(twelveHourOf)).toEqual([
      12, 1, 11, 12, 1, 11,
    ]);
    expect(periodText(0)).toBe("a. m.");
    expect(periodText(11)).toBe("a. m.");
    expect(periodText(12)).toBe("p. m.");
  });

  it("en 12 h la hora va sin cero; en 24 h, con dos cifras; Píxel siempre con dos", () => {
    expect(hourText(time(21, true))).toBe("9");
    expect(hourText(time(9, false))).toBe("09");
    expect(hourText(time(0, false))).toBe("00");
    expect(paddedHourText(time(21, true))).toBe("09");
    expect(paddedHourText(time(0, true))).toBe("12");
  });

  it("Despertador apaga la primera cifra de una hora de una cifra solo en 12 h", () => {
    expect(alarmHourDigits(time(21, true))).toEqual([null, "9"]);
    expect(alarmHourDigits(time(22, true))).toEqual(["1", "0"]);
    expect(alarmHourDigits(time(9, false))).toEqual(["0", "9"]);
  });

  it("Tarjeta saluda y pone el sol o la luna según la hora", () => {
    expect([4, 5, 11, 12, 19, 20].map(greetingFor)).toEqual([
      "Buenas noches",
      "Buenos días",
      "Buenos días",
      "Buenas tardes",
      "Buenas tardes",
      "Buenas noches",
    ]);
    expect([5, 6, 18, 19].map(isDaytime)).toEqual([false, true, true, false]);
  });

  it("las agujas: la de las horas avanza con los minutos", () => {
    expect(handAngles({ hour: 15, minute: 30 })).toEqual({
      hour: 105,
      minute: 180,
    });
  });
});

describe("la fecha", () => {
  it("la semana empieza en lunes, con la X del miércoles", () => {
    expect(WEEKDAY_LETTERS.join(" ")).toBe("L M X J V S D");
  });

  it("la cuadrícula del mes: años bisiestos y meses que empiezan en domingo o en lunes", () => {
    // Febrero de 2024 (bisiesto) empezó en jueves.
    expect(monthGrid({ year: 2024, month: 2, day: 1 })).toEqual({
      leadingBlanks: 3,
      daysInMonth: 29,
      rows: 5,
    });
    // Febrero de 2026 empieza en domingo.
    expect(monthGrid({ year: 2026, month: 2, day: 1 })).toEqual({
      leadingBlanks: 6,
      daysInMonth: 28,
      rows: 5,
    });
    // Febrero de 2021 empezó en lunes: cabe en 4 filas.
    expect(monthGrid({ year: 2021, month: 2, day: 1 }).rows).toBe(4);
    // Agosto de 2026 empieza en sábado y tiene 31 días: 6 filas.
    expect(monthGrid({ year: 2026, month: 8, day: 1 }).rows).toBe(6);
  });

  it("la semana de la fecha, de lunes a domingo, también si cambia de mes", () => {
    expect(weekDays({ year: 2026, month: 12, day: 23 })).toEqual({
      days: [21, 22, 23, 24, 25, 26, 27],
      todayIndex: 2,
    });
    expect(weekDays({ year: 2026, month: 12, day: 31 })).toEqual({
      days: [28, 29, 30, 31, 1, 2, 3],
      todayIndex: 3,
    });
    expect(weekDays({ year: 2027, month: 1, day: 3 }).todayIndex).toBe(6);
  });

  it("la Píldora escribe la fecha corta sin puntos", () => {
    expect(pillDateText(dateOf({ year: 2026, month: 12, day: 23 }))).toBe(
      "mié, 23 dic"
    );
  });
});
