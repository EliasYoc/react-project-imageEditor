import type { SegmentedItem } from "../../../components/ui/Segmented";
import { periodText } from "../../../editor/elements/timeDate/timeDateFormat";
import type { DateDesign, TimeDesign } from "../../../editor/model/types";

/** Los textos de los paneles «Hora» y «Fecha», los del boceto aprobado. */
export const TIME_DATE_TEXTS = {
  addTime: "Añadir hora",
  addDate: "Añadir fecha",
  timeTitle: "Hora",
  dateTitle: "Fecha",
  editTime: "Editar la hora",
  editDate: "Editar la fecha",
  hour: "Hora",
  /** El nombre del campo de los minutos para el lector de pantalla (no se ve). */
  minutes: "Minutos",
  now: "Ahora",
  date: "Fecha",
  today: "Hoy",
  /** El nombre de «a. m. | p. m.» para el lector de pantalla (no se ve). */
  period: "Mañana o tarde",
  format: "Formato",
  movement: "Movimiento",
  color: "Color",
  design: "Diseño",
} as const;

export const TIME_DESIGN_LABELS: Record<TimeDesign, string> = {
  big: "Grande",
  pill: "Píldora",
  hands: "Agujas",
  flip: "Volteo",
  alarm: "Despertador",
  neon: "Neón",
  card: "Tarjeta",
  pixel: "Píxel",
};

export const DATE_DESIGN_LABELS: Record<DateDesign, string> = {
  calendar: "Calendario",
  month: "Mes",
  week: "Semana",
  stamp: "Sello",
  film: "Cámara",
  elegant: "Elegante",
  pill: "Píldora",
  label: "Etiqueta",
};

/** Los diseños en el orden de la rejilla de «Diseño». */
export const TIME_DESIGNS = Object.keys(TIME_DESIGN_LABELS) as TimeDesign[];
export const DATE_DESIGNS = Object.keys(DATE_DESIGN_LABELS) as DateDesign[];

type Three<T> = readonly [T, T, T];

/** El nombre de cada color de «Color» para el lector de pantalla. */
export const TIME_COLOR_NAMES: Record<TimeDesign, Three<string>> = {
  big: ["Blanco", "Negro", "Amarillo"],
  pill: ["Blanco", "Negro", "Azul"],
  hands: ["Blanco", "Negro", "Crema"],
  flip: ["Negro", "Blanco", "Naranja"],
  alarm: ["Rojo", "Verde", "Azul"],
  neon: ["Rosa", "Azul", "Verde"],
  card: ["Blanco", "Negro", "Azul noche"],
  pixel: ["Blanco", "Amarillo", "Verde"],
};

export const DATE_COLOR_NAMES: Record<DateDesign, Three<string>> = {
  calendar: ["Rojo", "Azul", "Negro"],
  month: ["Blanco", "Negro", "Crema"],
  week: ["Blanco", "Negro", "Rosa"],
  stamp: ["Tinta azul", "Tinta roja", "Tinta negra"],
  film: ["Naranja", "Rojo", "Amarillo"],
  elegant: ["Blanco", "Negro", "Dorado"],
  pill: ["Blanco", "Negro", "Azul"],
  label: ["Negro", "Rojo", "Azul"],
};

export type TimeFormat = "12" | "24";

export const TIME_FORMAT_ITEMS: readonly SegmentedItem<TimeFormat>[] = [
  { value: "12", label: "12 h" },
  { value: "24", label: "24 h" },
];

export type TimePeriod = "morning" | "afternoon";

export const TIME_PERIOD_ITEMS: readonly SegmentedItem<TimePeriod>[] = [
  { value: "morning", label: periodText(0) },
  { value: "afternoon", label: periodText(12) },
];

export type TimeMovement = "still" | "animated";

export const TIME_MOVEMENT_ITEMS: readonly SegmentedItem<TimeMovement>[] = [
  { value: "still", label: "Quieto" },
  { value: "animated", label: "Animado" },
];

/**
 * Lo que se escribe seguido en la hora, los minutos o la fecha es un solo
 * paso del historial: deshacer no va número a número.
 */
export const TIME_DATE_FIELD_MERGE_KEY = "time-date-field";
