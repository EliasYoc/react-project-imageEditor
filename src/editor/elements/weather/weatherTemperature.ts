import type {
  Temperature,
  TemperatureUnit,
  WeatherDesign,
  WeatherElement,
} from "../../model/types";

/** Signo menos tipográfico: el guion se ve demasiado corto junto a los números. */
const MINUS = "\u2212";

/**
 * Las temperaturas que se pueden escribir, en °C: un poco más allá de la más
 * baja medida en la Tierra (−89 °C) y de la más alta (57 °C).
 */
const RANGE_IN_CELSIUS = { min: -90, max: 60 };

export const convertTemperature = (
  value: number,
  from: TemperatureUnit,
  to: TemperatureUnit
) => {
  if (from === to) return value;
  return to === "F" ? (value * 9) / 5 + 32 : ((value - 32) * 5) / 9;
};

/** El rango que se puede escribir en `unit`: de −90 a 60 °C, o de −130 a 140 °F. */
export const temperatureRange = (unit: TemperatureUnit) => ({
  min: Math.round(convertTemperature(RANGE_IN_CELSIUS.min, "C", unit)),
  max: Math.round(convertTemperature(RANGE_IN_CELSIUS.max, "C", unit)),
});

/**
 * La temperatura que muestra el sticker, entera. Se calcula siempre desde la
 * que escribió el usuario, así que ir y volver de unidad no la cambia
 * (71 °F → 22 °C → 71 °F). null si no tiene (el campo vacío).
 */
export const shownTemperature = ({
  typed,
  unit,
}: Pick<WeatherElement, "typed" | "unit">) =>
  typed === null
    ? null
    : // `|| 0`: sin el «−0» que da redondear, p. ej., −0,4.
      Math.round(convertTemperature(typed.value, typed.unit, unit)) || 0;

/** Sin límite: la temperatura se ve con cualquier valor. */
const ANY_TEMPERATURE = { min: -Infinity, max: Infinity };

/**
 * Con qué temperaturas, en °C, el sticker la lleva escrita en cada diseño.
 * Fuera, sale sin ella: un sol con −20 °C, lluvia con −20 °C (ya nevaría) o
 * nieve con 20 °C no tienen sentido. Se compara la temperatura redondeada en °C, así que ocultarla no
 * depende de la unidad en que se vea (13 °F son −11 °C).
 */
export const DESIGN_TEMPERATURES: Record<
  WeatherDesign,
  { min: number; max: number }
> = {
  sunny: { min: -10, max: Infinity },
  partlyCloudy: ANY_TEMPERATURE,
  cloudy: ANY_TEMPERATURE,
  rain: { min: -10, max: Infinity },
  storm: { min: -10, max: Infinity },
  snow: { min: -Infinity, max: 5 },
  fog: ANY_TEMPERATURE,
  night: ANY_TEMPERATURE,
};

/** El límite de su diseño que pasa la temperatura, en la unidad en que se ve. */
export interface DesignLimit {
  /** Por abajo (Soleado: desde −10 °C) o por arriba (Nieve: hasta 5 °C). */
  isMinimum: boolean;
  value: number;
}

/**
 * Si la temperatura no tiene sentido con el diseño, el límite que pasa; si
 * no (o si no hay temperatura), null.
 */
export const passedDesignLimit = ({
  typed,
  unit,
  design,
}: Pick<WeatherElement, "typed" | "unit" | "design">): DesignLimit | null => {
  const celsius = shownTemperature({ typed, unit: "C" });
  if (celsius === null) return null;
  const { min, max } = DESIGN_TEMPERATURES[design];
  if (celsius >= min && celsius <= max) return null;
  const isMinimum = celsius < min;
  const limit = isMinimum ? min : max;
  return { isMinimum, value: Math.round(convertTemperature(limit, "C", unit)) };
};

/**
 * La temperatura que lleva escrita el sticker: null si no hay (el campo
 * vacío) o si no tiene sentido con su diseño.
 */
export const stickerTemperature = (
  weather: Pick<WeatherElement, "typed" | "unit" | "design">
) => (passedDesignLimit(weather) ? null : shownTemperature(weather));

/**
 * Lee lo escrito en el campo: una temperatura entera dentro del rango de
 * `unit`, o null si no lo es (vacío, solo el signo, letras, demasiado
 * grande…). Acepta el signo menos tipográfico (−) y el guion.
 */
export const parseTemperature = (
  text: string,
  unit: TemperatureUnit
): Temperature | null => {
  const normalized = text.trim().replace(MINUS, "-");
  if (!/^-?\d{1,3}$/.test(normalized)) return null;
  const value = Number(normalized) || 0;
  const { min, max } = temperatureRange(unit);
  return value >= min && value <= max ? { value, unit } : null;
};

/**
 * Si el campo deja escribir `text`: vacío, solo el signo menos (para empezar
 * un negativo) o un entero dentro del rango de `unit`. Lo demás (letras,
 * decimales, un número fuera del rango) no llega a escribirse.
 */
export const isAllowedTemperatureText = (
  text: string,
  unit: TemperatureUnit
) => {
  const normalized = text.trim().replace(MINUS, "-");
  return (
    normalized === "" ||
    normalized === "-" ||
    parseTemperature(normalized, unit) !== null
  );
};

/**
 * La temperatura como se escribe, con el signo menos tipográfico. Sin
 * temperatura (null), el campo vacío.
 */
export const formatTemperature = (value: number | null) => {
  if (value === null) return "";
  return value < 0 ? `${MINUS}${Math.abs(value)}` : String(value);
};

/** El mismo número con el signo cambiado, como texto («±»). */
export const toggleTemperatureSign = (text: string) => {
  const trimmed = text.trim();
  if (trimmed.startsWith("-") || trimmed.startsWith(MINUS)) {
    return trimmed.slice(1);
  }
  return `${MINUS}${trimmed}`;
};
