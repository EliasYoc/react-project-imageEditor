import { ensureFont, isFontReady } from "../fontLoader";

/** La fuente de la temperatura: Rubik, como las notificaciones. */
export const WEATHER_FONT_ID = "rubik";
/** El peso de los números. */
export const WEATHER_NUMBER_WEIGHT = 700;
/** El peso de la unidad («°C», «°F»). */
export const WEATHER_UNIT_WEIGHT = 600;

const WEATHER_FONT_WEIGHTS = [WEATHER_NUMBER_WEIGHT, WEATHER_UNIT_WEIGHT];

/** Las fuentes del clima ya se pueden usar para pintar. */
export const areWeatherFontsReady = () =>
  WEATHER_FONT_WEIGHTS.every((weight) => isFontReady(WEATHER_FONT_ID, weight));

/**
 * Descarga las fuentes del clima. Hay que esperarlas antes de pintar: si no,
 * la temperatura sale con la de reserva y cambia de golpe al llegar.
 */
export const ensureWeatherFonts = () =>
  Promise.all(
    WEATHER_FONT_WEIGHTS.map((weight) => ensureFont(WEATHER_FONT_ID, weight))
  );
