/**
 * Un momento de un video o un audio como "minutos:segundos" (65,4 → "1:05").
 * Los segundos se redondean hacia abajo: hasta que no pasa un segundo entero,
 * no cambia. Antes, a milésimas: un segundo recortado puede medir 0,9999.
 */
export const formatTime = (seconds: number) => {
  const total = Number.isFinite(seconds)
    ? Math.max(0, Math.floor(Number(seconds.toFixed(3))))
    : 0;
  const minutes = Math.floor(total / 60);
  return `${minutes}:${String(total % 60).padStart(2, "0")}`;
};

/** Redondeado a décimas, que es lo que se ve. */
const roundToTenths = (seconds: number) => Math.round(seconds * 10) / 10;

/** Décimas con coma, sin «,0»: 9,6 → "9,6"; 5 → "5". */
const formatTenths = (value: number) =>
  Number.isInteger(value) ? String(value) : value.toFixed(1).replace(".", ",");

/** Una duración: 9,6 → "9,6 s". */
export const formatSeconds = (seconds: number) =>
  `${formatTenths(roundToTenths(seconds))} s`;

/** Un momento de un video o un audio, con décimas: 70,5 → "1:10,5"; 9 → "0:09". */
export const formatClock = (seconds: number) => {
  const rounded = roundToTenths(Math.max(0, seconds));
  const minutes = Math.floor(rounded / 60);
  const rest = roundToTenths(rounded - minutes * 60);
  const text = formatTenths(rest);
  return `${minutes}:${text.padStart(Number.isInteger(rest) ? 2 : 4, "0")}`;
};
