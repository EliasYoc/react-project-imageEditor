import type { ToastTiming } from "../../../lib/canvasToast/toastTiming";

/** Lo más estrecho que se dibujan la entrada y la salida, en %: si no, no se verían. */
const MIN_EDGE_PERCENT = 6;

/** El ancho de cada parte de la barra del tiempo, en %. */
export interface TimingBarWidths {
  entry: number;
  loading: number;
  stay: number;
  exit: number;
}

export const timingBarWidths = (timing: ToastTiming): TimingBarWidths => {
  const percent = (seconds: number) => (seconds / timing.total) * 100;
  const entry = Math.max(MIN_EDGE_PERCENT, percent(timing.entry));
  const exit = Math.max(MIN_EDGE_PERCENT, percent(timing.exit));
  const loading = percent(timing.loading);
  return { entry, loading, stay: 100 - entry - loading - exit, exit };
};

/**
 * Dónde va (en %) el segundo `seconds` de la animación en la barra: la
 * entrada y la carga hasta que se abre, lo que se queda y la salida. null
 * después de irse.
 */
export const timingBarPercent = (
  timing: ToastTiming,
  widths: TimingBarWidths,
  seconds: number
): number | null => {
  const opened = widths.entry + widths.loading;
  const leaves = timing.restAt + timing.stay;
  if (seconds > timing.total) return null;
  if (seconds <= timing.restAt) return (seconds / timing.restAt) * opened;
  if (seconds <= leaves) {
    return opened + ((seconds - timing.restAt) / timing.stay) * widths.stay;
  }
  return (
    opened + widths.stay + ((seconds - leaves) / timing.exit) * widths.exit
  );
};
