import type { CalendarDay } from "../../model/types";
import {
  dateOf,
  monthName,
  monthShortName,
  padTwo,
} from "../timeDate/timeDateFormat";

/** «12 de marzo de 2024». */
export const longDate = (day: CalendarDay) =>
  `${day.day} de ${monthName(dateOf(day))} de ${day.year}`;

/** «12 mar 2024». */
export const shortDate = (day: CalendarDay) =>
  `${day.day} ${monthShortName(dateOf(day))} ${day.year}`;

/** «12/03/2024». */
export const numericDate = ({ day, month, year }: CalendarDay) =>
  `${padTwo(day)}/${padTwo(month)}/${year}`;
