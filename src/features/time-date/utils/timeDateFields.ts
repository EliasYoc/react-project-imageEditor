import { padTwo } from "../../../editor/elements/timeDate/timeDateFormat";
import type { DateElement } from "../../../editor/model/types";

/*
 * Lo que se escribe en los campos de los paneles «Hora» y «Fecha». Se
 * comprueba aquí, al entrar: el sticker solo recibe horas y fechas válidas.
 */

/** Lo más alto que se puede escribir en la hora: 12 en 12 h y 23 en 24 h. */
export const maxHourInField = (isTwelveHour: boolean) =>
  isTwelveHour ? 12 : 23;

export const MAX_MINUTE = 59;

/**
 * Se puede escribir `text` en un campo de dos cifras: vacío (para borrar y
 * escribir otro) o hasta dos cifras que no pasan de `max`.
 */
export const isAllowedFieldText = (text: string, max: number) =>
  /^\d{0,2}$/.test(text) && (text === "" || Number(text) <= max);

/**
 * La hora (de 0 a 23) de lo escrito en el campo, o null si todavía no es una
 * hora: vacío, o un 0 en 12 h (el principio de «01»). En 12 h, la mañana o
 * la tarde es la que ya tenía.
 */
export const hourFromField = (
  text: string,
  isTwelveHour: boolean,
  isAfternoon: boolean
): number | null => {
  if (text === "") return null;
  const value = Number(text);
  if (!isTwelveHour) return value;
  if (value < 1) return null;
  return (value % 12) + (isAfternoon ? 12 : 0);
};

/** Los minutos de lo escrito en el campo, o null si está vacío. */
export const minuteFromField = (text: string) =>
  text === "" ? null : Number(text);

type DateFields = Pick<DateElement, "year" | "month" | "day">;

export const MIN_YEAR = 1900;
export const MAX_YEAR = 2100;

/** Lo que va en el `value` del `input type="date"`: «2026-12-23». */
export const dateInputValue = ({ year, month, day }: DateFields) =>
  `${String(year).padStart(4, "0")}-${padTwo(month)}-${padTwo(day)}`;

/**
 * La fecha del `input type="date"`, o null si no es una fecha de 1900 a 2100:
 * vacía, o a medio escribir (al teclear el año, el navegador manda «0002»).
 */
export const dateFromInput = (value: string): DateFields | null => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const [year, month, day] = match.slice(1).map(Number);
  if (year < MIN_YEAR || year > MAX_YEAR) return null;
  return { year, month, day };
};

/** La hora de ahora, la que pone «Ahora» (después no sigue corriendo). */
export const timeNow = (now = new Date()) => ({
  hour: now.getHours(),
  minute: now.getMinutes(),
});

/** La fecha de hoy, la que pone «Hoy». */
export const dateToday = (now = new Date()): DateFields => ({
  year: now.getFullYear(),
  month: now.getMonth() + 1,
  day: now.getDate(),
});
