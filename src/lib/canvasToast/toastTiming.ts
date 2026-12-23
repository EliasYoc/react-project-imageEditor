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
export const STAY_SECONDS = { min: 5, max: 25 } as const;
/** Cuánto puede girar el círculo de «cargando», en segundos. */
export const LOADING_SECONDS = { min: 2, max: 6 } as const;

/** Radianes por segundo del círculo de «cargando» (algo más de una vuelta). */
const SPINNER_SPEED = 7;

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

/** Cómo se ve la notificación en un momento. */
export interface ToastFrame {
  isVisible: boolean;
  /** Escala de toda la notificación, alrededor de la cápsula. */
  scale: number;
  opacity: number;
  /** Cuánto se aparta hacia su borde (0: en su sitio). */
  slide: number;
  /** Cuánto se ha abierto la caja, a lo ancho y a lo alto (el resorte se pasa un poco de 1). */
  openWidth: number;
  openHeight: number;
  /** Opacidad de la descripción. */
  contentOpacity: number;
  /** De «cargando» (0) al mensaje (1). */
  morph: number;
  /** Giro del círculo de «cargando», en radianes. */
  spinnerAngle: number;
}

const clamp01 = (value: number) => Math.max(0, Math.min(1, value));

/** Un resorte amortiguado: sale de 0, se pasa un poco de 1 y se asienta. */
export const spring = (progress: number, damping: number, frequency: number) =>
  1 - Math.exp(-damping * progress) * Math.cos(frequency * progress);

const easeInOutCubic = (progress: number) =>
  progress < 0.5 ? 4 * progress ** 3 : 1 - (-2 * progress + 2) ** 3 / 2;

/** Cómo se ve en el segundo `seconds`, contado desde que empieza a aparecer. */
export const toastFrameAt = (
  seconds: number,
  timing: ToastTiming
): ToastFrame => {
  const open = timing.hasBody ? 1 : 0;
  const frame: ToastFrame = {
    isVisible: seconds >= 0 && seconds < timing.total,
    scale: 1,
    opacity: 1,
    slide: 0,
    openWidth: open,
    openHeight: open,
    contentOpacity: 1,
    morph: 1,
    spinnerAngle: seconds * SPINNER_SPEED,
  };
  if (!frame.isVisible) return frame;

  const changeStart = APPEAR_SECONDS + timing.loading;
  const stayEnd = timing.restAt + timing.stay;
  const closed = { openWidth: 0, openHeight: 0, contentOpacity: 0 };

  if (seconds < APPEAR_SECONDS) {
    const progress = seconds / APPEAR_SECONDS;
    const bounce = spring(progress, 6.5, 9.5);
    return {
      ...frame,
      ...closed,
      scale: 0.55 + 0.45 * bounce,
      opacity: clamp01(progress * 2.5),
      slide: 1 - bounce,
      morph: timing.loading > 0 ? 0 : 1,
    };
  }
  if (seconds < changeStart) return { ...frame, ...closed, morph: 0 };
  if (seconds < timing.restAt) {
    const progress = (seconds - changeStart) / timing.change;
    const morph = timing.loading > 0 ? progress : 1;
    if (!timing.hasBody) return { ...frame, ...closed, morph };
    return {
      ...frame,
      morph,
      openWidth: Math.max(0, spring(progress, 5.5, 11)),
      openHeight: Math.max(0, spring(progress, 7, 8)),
      contentOpacity: clamp01((progress - 0.35) / 0.45),
    };
  }
  if (seconds < stayEnd) return frame;
  if (timing.hasBody && seconds < stayEnd + COLLAPSE_SECONDS) {
    const progress = (seconds - stayEnd) / COLLAPSE_SECONDS;
    const openness = 1 - easeInOutCubic(progress);
    return {
      ...frame,
      openWidth: openness,
      openHeight: openness,
      contentOpacity: 1 - clamp01(progress / 0.35),
    };
  }
  const progress = (seconds - (timing.total - VANISH_SECONDS)) / VANISH_SECONDS;
  return {
    ...frame,
    ...closed,
    scale: 1 - 0.35 * progress ** 2,
    opacity: 1 - progress,
    slide: progress * 0.6,
  };
};

/** Cómo se ve quieta y abierta, mientras se queda. */
export const restingToastFrame = (timing: ToastTiming) =>
  toastFrameAt(timing.restAt, timing);

/**
 * Si en el segundo `seconds` se está moviendo (al entrar, al cargar o al
 * salir): entonces hay que repintarla en cada frame. Quieta o sin verse, no.
 */
export const isToastMoving = (seconds: number, timing: ToastTiming) =>
  seconds >= 0 &&
  seconds < timing.total &&
  (seconds < timing.restAt || seconds >= timing.restAt + timing.stay);
