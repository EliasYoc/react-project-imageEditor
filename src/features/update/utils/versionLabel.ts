const VERSION_DATE_FORMAT = new Intl.DateTimeFormat("es", {
  dateStyle: "medium",
  timeStyle: "short",
});

/**
 * El texto que identifica una versión de la app por la fecha y la hora de su
 * build (p. ej. "Versión del 6 dic 2026, 18:05"). Con la hora, dos
 * despliegues del mismo día se distinguen.
 */
export const formatVersionLabel = (buildTime: Date) =>
  `Versión del ${VERSION_DATE_FORMAT.format(buildTime)}`;
