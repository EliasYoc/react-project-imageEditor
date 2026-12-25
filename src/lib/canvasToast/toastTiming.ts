import type { ToastConfig } from "./toastTypes";

/** Lo que tarda la cápsula en aparecer, en segundos. */
export const APPEAR_SECONDS = 0.4;
/** Lo que tarda en pasar de «cargando» al mensaje y en abrirse la caja. */
export const CHANGE_SECONDS = 0.5;
/** Lo que tarda la caja en cerrarse al salir. */
export const COLLAPSE_SECONDS = 0.4;
/** Lo que tarda la cápsula en irse. */
export const VANISH_SECONDS = 0.3;

/** Cuánto se puede quedar abierta, en segundos. */
export const STAY_SECONDS = { min: 3, max: 7 } as const;
/** Cuánto puede girar el círculo de «cargando», en segundos. */
export const LOADING_SECONDS = { min: 1.5, max: 3 } as const;

/** Cuándo pasa cada cosa, en segundos desde que empieza a aparecer. */
export interface ToastTiming {
  /** Si tiene descripción: entonces se abre la caja. */
  hasBody: boolean;
  /** Lo que gira el círculo (0 si no empieza cargando). */
  loading: number;
  /** Lo que tarda en cambiar al mensaje o en abrirse (0 si no hace ninguna de las dos). */
  change: number;
  /** La entrada sin contar la carga: aparecer y cambiar. */
  entry: number;
  stay: number;
  /** La salida: cerrar la caja (si la hay) e irse. */
  exit: number;
  /** Cuándo termina de abrirse y empieza a quedarse. */
  restAt: number;
  total: number;
}

export const toastTiming = ({
  description,
  isLoading,
  loadingSeconds,
  staySeconds,
}: Pick<
  ToastConfig,
  "description" | "isLoading" | "loadingSeconds" | "staySeconds"
>): ToastTiming => {
  const hasBody = description.trim() !== "";
  const loading = isLoading ? loadingSeconds : 0;
  const change = isLoading || hasBody ? CHANGE_SECONDS : 0;
  const exit = hasBody ? COLLAPSE_SECONDS + VANISH_SECONDS : VANISH_SECONDS;
  const restAt = APPEAR_SECONDS + loading + change;
  return {
    hasBody,
    loading,
    change,
    entry: APPEAR_SECONDS + change,
    stay: staySeconds,
    exit,
    restAt,
    total: restAt + staySeconds + exit,
  };
};
