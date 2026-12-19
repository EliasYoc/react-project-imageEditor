import type { Point } from "../../model/types";

/** Presión con el puntero muy rápido y al empezar el trazo. */
const MIN_PRESSURE = 0.2;
/**
 * A esta velocidad en la pantalla (px/s), la presión queda al 37 % (e⁻¹) del
 * camino de la mínima a la máxima. Despacio (100 px/s) sale casi 0,9; a
 * velocidad normal (500 px/s), 0,6; deprisa (1500 px/s), 0,3.
 */
const SPEED_SCALE = 700;
/**
 * Velocidad supuesta al empezar: alta, para que el trazo empiece claro y se
 * oscurezca en unas decenas de milisegundos (la punta sale afilada).
 */
const START_SPEED = 2000;
/**
 * Cuánto tarda la velocidad medida en alcanzar a la real (ms): suaviza el
 * temblor de un evento a otro.
 */
const SMOOTHING_MS = 40;
/** Tiempo mínimo entre dos muestras: algunas llegan con la misma hora. */
const MIN_INTERVAL_MS = 4;

/**
 * Presión simulada para el dedo y el ratón, que no la miden: sale de la
 * velocidad del puntero en la pantalla. Despacio, presión alta (trazo oscuro
 * y grueso); deprisa, baja (claro y fino), como al sombrear rápido con un
 * lápiz.
 *
 * Se mide por tiempo, no por evento: un ratón de 1000 Hz y un dedo a 60 Hz
 * dan la misma presión a la misma velocidad.
 *
 * Devuelve una función que recibe cada punto del trazo (en el documento),
 * su hora (`timeStamp`, en ms) y la escala de la vista, y da su presión.
 */
export const createPressureSimulator = () => {
  let last: { point: Point; time: number } | null = null;
  let speed = START_SPEED;
  return (point: Point, time: number, viewScale: number) => {
    if (last) {
      const elapsed = Math.max(MIN_INTERVAL_MS, time - last.time);
      const onScreen =
        Math.hypot(point.x - last.point.x, point.y - last.point.y) * viewScale;
      const current = (onScreen / elapsed) * 1000;
      speed += (current - speed) * (1 - Math.exp(-elapsed / SMOOTHING_MS));
    }
    last = { point, time };
    return MIN_PRESSURE + (1 - MIN_PRESSURE) * Math.exp(-speed / SPEED_SCALE);
  };
};

export type PressureSimulator = ReturnType<typeof createPressureSimulator>;
