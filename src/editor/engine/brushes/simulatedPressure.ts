import type { BrushPresetId, Point } from "../../model/types";
import { getBrushPreset } from "./presets";

/** Cómo responde la presión simulada: el grano y la tinta no piden lo mismo. */
interface PressureProfile {
  /** Presión con el puntero muy rápido. */
  min: number;
  /** Velocidad supuesta al empezar, en px/s de la pantalla. */
  startSpeed: number;
  /** Lo más que cuenta el tiempo entre dos muestras, en ms. */
  maxInterval: number;
}

/**
 * El lápiz sobre papel: supone que empieza deprisa, para que el trazo empiece
 * claro y se oscurezca en unas decenas de milisegundos (la punta sale
 * afilada).
 */
const GRAIN_PROFILE: PressureProfile = {
  min: 0.2,
  startSpeed: 2000,
  maxInterval: Infinity,
};

/**
 * La tinta: empieza con presión 0,5, la que da el tamaño del pincel, así que
 * un toque deja un punto de ese tamaño. Adelgaza más que el lápiz, y pararse
 * a mitad de un trazo no deja un bulto (una pausa cuenta como 32 ms).
 */
const INK_PROFILE: PressureProfile = {
  min: 0.05,
  startSpeed: 520,
  maxInterval: 32,
};

/**
 * A esta velocidad en la pantalla (px/s), la presión queda al 37 % (e⁻¹) del
 * camino de la mínima a la máxima. Despacio (100 px/s) sale casi 0,9; a
 * velocidad normal (500 px/s), 0,5–0,6; deprisa (1500 px/s), 0,2–0,3.
 */
const SPEED_SCALE = 700;
/**
 * Cuánto tarda la velocidad medida en alcanzar a la real (ms): suaviza el
 * temblor de un evento a otro.
 */
const SMOOTHING_MS = 40;
/** Tiempo mínimo entre dos muestras: algunas llegan con la misma hora. */
const MIN_INTERVAL_MS = 4;

/** Los pinceles que cambian mucho con la presión; los demás no la simulan. */
const profileOf = (id: BrushPresetId) => {
  const preset = getBrushPreset(id);
  if (preset.engine === "grain") return GRAIN_PROFILE;
  if (preset.engine === "ink" && preset.simulatesPressure) return INK_PROFILE;
  return null;
};

/**
 * Presión simulada para el dedo y el ratón, que no la miden: sale de la
 * velocidad del puntero en la pantalla. Despacio, presión alta (trazo oscuro
 * y grueso); deprisa, baja (claro y fino), como al sombrear rápido con un
 * lápiz.
 *
 * Se mide por tiempo y en la pantalla, no por evento: un ratón de 1000 Hz y
 * un dedo a 60 Hz dan la misma presión a la misma velocidad, con cualquier
 * zoom.
 *
 * Devuelve una función que recibe cada punto del trazo (en el documento),
 * su hora (`timeStamp`, en ms) y la escala de la vista, y da su presión; o
 * null si el pincel no la simula.
 */
export const createPressureSimulator = (id: BrushPresetId) => {
  const profile = profileOf(id);
  if (!profile) return null;
  const { min, startSpeed, maxInterval } = profile;
  let last: { point: Point; time: number } | null = null;
  let speed = startSpeed;
  return (point: Point, time: number, viewScale: number) => {
    if (last) {
      const elapsed = Math.min(
        maxInterval,
        Math.max(MIN_INTERVAL_MS, time - last.time)
      );
      const onScreen =
        Math.hypot(point.x - last.point.x, point.y - last.point.y) * viewScale;
      const current = (onScreen / elapsed) * 1000;
      speed += (current - speed) * (1 - Math.exp(-elapsed / SMOOTHING_MS));
    }
    last = { point, time };
    return min + (1 - min) * Math.exp(-speed / SPEED_SCALE);
  };
};

export type PressureSimulator = NonNullable<
  ReturnType<typeof createPressureSimulator>
>;
