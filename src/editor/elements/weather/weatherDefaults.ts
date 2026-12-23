import type { TemperatureUnit, WeatherDesign } from "../../model/types";

/*
 * Lo que necesita el store para crear el clima. Va aparte del resto de
 * `weather/`: lo que importa el store entra entero en el chunk del inicio.
 */

/** Lado del sticker en sus unidades: `scale` lo lleva a píxeles del documento. */
export const WEATHER_SIZE = 200;

/** La temperatura con que empieza, en cada unidad (24 °C son unos 75 °F). */
export const DEFAULT_TEMPERATURE: Record<TemperatureUnit, number> = {
  C: 24,
  F: 75,
};

export const DEFAULT_WEATHER_DESIGN: WeatherDesign = "sunny";
