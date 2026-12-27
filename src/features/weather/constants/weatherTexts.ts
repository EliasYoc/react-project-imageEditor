import type { SegmentedItem } from "../../../components/ui/Segmented";
import type {
  TemperatureUnit,
  WeatherDesign,
} from "../../../editor/model/types";

/** Los textos del clima, los del boceto aprobado. */
export const WEATHER_TEXTS = {
  add: "Añadir clima",
  title: "Clima",
  description:
    "No es el clima real: lo eliges tú. Por ahora, la app funciona sin conexión y no recopila ningún dato.",
  edit: "Editar el clima",
  temperature: "Temperatura",
  /** El nombre del botón «±» para el lector de pantalla (no se ve). */
  toggleSign: "Cambiar el signo",
  /** El nombre de «°C | °F» para el lector de pantalla (no se ve). */
  unit: "Unidad",
  movement: "Movimiento",
  design: "Diseño",
} as const;

export const WEATHER_DESIGN_LABELS: Record<WeatherDesign, string> = {
  sunny: "Soleado",
  partlyCloudy: "Sol y nubes",
  cloudy: "Nublado",
  rain: "Lluvia",
  storm: "Tormenta",
  snow: "Nieve",
  fog: "Niebla",
  night: "Noche",
};

export const TEMPERATURE_UNIT_ITEMS: readonly SegmentedItem<TemperatureUnit>[] =
  [
    { value: "C", label: "°C" },
    { value: "F", label: "°F" },
  ];

export type WeatherMovement = "still" | "animated";

export const WEATHER_MOVEMENT_ITEMS: readonly SegmentedItem<WeatherMovement>[] =
  [
    { value: "still", label: "Quieto" },
    { value: "animated", label: "Animado" },
  ];

/**
 * Por qué el sticker sale sin la temperatura: no tiene sentido con su diseño.
 * `limit` ya va escrito con su unidad («−10 °C», «41 °F»).
 */
export const designLimitHint = (
  design: string,
  isMinimum: boolean,
  limit: string
) =>
  `Con ${design}, la temperatura solo se ve ${isMinimum ? "desde" : "hasta"} ${limit}.`;

/**
 * Lo que se escribe seguido en la temperatura es un solo paso del historial:
 * deshacer no va número a número.
 */
export const TEMPERATURE_MERGE_KEY = "weather-temperature";
