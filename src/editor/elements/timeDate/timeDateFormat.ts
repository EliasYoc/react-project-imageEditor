import type { DateElement, TimeElement } from "../../model/types";

/*
 * Lo que escriben los stickers de hora y fecha. Se calcula al pintar, a
 * partir de la hora o la fecha guardadas: no se guarda.
 */

export const padTwo = (value: number) => String(value).padStart(2, "0");

/** La hora del reloj de 12 h: las 0 y las 12 son las 12. */
export const twelveHourOf = (hour: number) => hour % 12 || 12;

type TimeFields = Pick<TimeElement, "hour" | "minute" | "isTwelveHour">;

/** La hora como la escriben casi todos los diseños: «9» en 12 h, «09» en 24 h. */
export const hourText = ({ hour, isTwelveHour }: TimeFields) =>
  isTwelveHour ? String(twelveHourOf(hour)) : padTwo(hour);

/** La hora siempre con dos cifras («09»), la de Píxel. */
export const paddedHourText = ({ hour, isTwelveHour }: TimeFields) =>
  padTwo(isTwelveHour ? twelveHourOf(hour) : hour);

/**
 * Las dos cifras de la hora de Despertador: en 12 h, la primera va apagada
 * (null) si la hora tiene una sola cifra, como en un despertador de verdad.
 */
export const alarmHourDigits = (time: TimeFields): (string | null)[] => {
  const text = paddedHourText(time);
  return time.isTwelveHour && text[0] === "0"
    ? [null, text[1]]
    : [text[0], text[1]];
};

export const minuteText = ({ minute }: TimeFields) => padTwo(minute);

/** «a. m.» o «p. m.», como se escribe en español. */
export const periodText = (hour: number) => (hour < 12 ? "a. m." : "p. m.");

/** «AM» o «PM», el de los relojes digitales (Despertador y Píxel). */
export const digitalPeriodText = (hour: number) => (hour < 12 ? "AM" : "PM");

/** El saludo de Tarjeta: días de 5 a 11, tardes de 12 a 19, noches el resto. */
export const greetingFor = (hour: number) => {
  if (hour >= 5 && hour < 12) return "Buenos días";
  if (hour >= 12 && hour < 20) return "Buenas tardes";
  return "Buenas noches";
};

/** Tarjeta lleva el sol de 6 a 18 y la luna el resto. */
export const isDaytime = (hour: number) => hour >= 6 && hour < 19;

/** Los ángulos de las agujas, en grados desde las 12, en el sentido del reloj. */
export const handAngles = ({
  hour,
  minute,
}: Pick<TimeElement, "hour" | "minute">) => ({
  hour: ((hour % 12) + minute / 60) * 30,
  minute: minute * 6,
});

type DateFields = Pick<DateElement, "year" | "month" | "day">;

export const dateOf = ({ year, month, day }: DateFields) =>
  new Date(year, month - 1, day);

/**
 * Un formato de fecha en español, sin puntos de abreviatura. Se crea una vez:
 * se usa en cada repintado del lienzo.
 */
const formatWith = (options: Intl.DateTimeFormatOptions) => {
  const intl = new Intl.DateTimeFormat("es", options);
  return (date: Date) => intl.format(date).replace(/\./g, "");
};

/** «miércoles». */
export const weekdayName = formatWith({ weekday: "long" });
/** «mié». */
export const weekdayShortName = formatWith({ weekday: "short" });
/** «diciembre». */
export const monthName = formatWith({ month: "long" });
/** «dic». */
export const monthShortName = formatWith({ month: "short" });
/** «mié, 23 dic», el texto de la Píldora. */
export const pillDateText = formatWith({
  weekday: "short",
  day: "numeric",
  month: "short",
});

export const capitalize = (text: string) =>
  text.charAt(0).toLocaleUpperCase("es") + text.slice(1);

export const upperCase = (text: string) => text.toLocaleUpperCase("es");

/** El día de la semana empezando en lunes: 0 es lunes y 6 es domingo. */
const mondayIndex = (date: Date) => (date.getDay() + 6) % 7;

/** «L M X J V S D»: la semana empieza en lunes (el 1 de enero de 2024 fue lunes). */
const weekdayLetter = formatWith({ weekday: "narrow" });
export const WEEKDAY_LETTERS = Array.from({ length: 7 }, (_, index) =>
  upperCase(weekdayLetter(new Date(2024, 0, 1 + index)))
);

/**
 * La cuadrícula del mes de Mes, empezando en lunes: cuántas casillas vacías
 * van antes del día 1, cuántos días tiene y cuántas filas ocupa.
 */
export const monthGrid = ({ year, month }: DateFields) => {
  const leadingBlanks = mondayIndex(new Date(year, month - 1, 1));
  const daysInMonth = new Date(year, month, 0).getDate();
  return {
    leadingBlanks,
    daysInMonth,
    rows: Math.ceil((leadingBlanks + daysInMonth) / 7),
  };
};

/** Los números de los 7 días de la semana de la fecha, de lunes a domingo. */
export const weekDays = (fields: DateFields) => {
  const date = dateOf(fields);
  const monday = fields.day - mondayIndex(date);
  return {
    days: Array.from({ length: 7 }, (_, index) =>
      new Date(fields.year, fields.month - 1, monday + index).getDate()
    ),
    todayIndex: mondayIndex(date),
  };
};
