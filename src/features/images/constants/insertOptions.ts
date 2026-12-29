/** Las opciones del menú «Insertar», en el orden en que salen. */
export const INSERT_OPTION_IDS = [
  "files",
  "weather",
  "audio",
  "photoFrame",
  "notification",
  "time",
  "date",
] as const;

export type InsertOptionId = (typeof INSERT_OPTION_IDS)[number];

export const INSERT_OPTION_LABELS: Record<InsertOptionId, string> = {
  files: "Archivos",
  weather: "Clima",
  audio: "Audio",
  photoFrame: "Marco",
  notification: "Notificación",
  time: "Hora",
  date: "Fecha",
};
