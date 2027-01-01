import type { KeyboardEvent } from "react";
import { handleStepKeys } from "../../../components/ui/sliderKeys";
import { formatClock } from "../../../lib/formatTime";

export interface SecondsSlider {
  label: string;
  value: number;
  min: number;
  max: number;
  /** Lo que mueve cada flecha, en segundos (Mayús, diez veces más). */
  step: number;
  /** Recibe a qué segundo se quiere ir, aunque pase de los topes. */
  onMove: (seconds: number) => void;
  /** Lo que lee el lector de pantalla; si no se dice, el valor. */
  valueText?: string;
}

/** Los atributos y las teclas de un slider que va por segundos. */
export const secondsSliderProps = ({
  label,
  value,
  min,
  max,
  step,
  onMove,
  valueText = formatClock(value),
}: SecondsSlider) => ({
  role: "slider",
  tabIndex: 0,
  "aria-label": label,
  "aria-orientation": "horizontal" as const,
  "aria-valuemin": Number(min.toFixed(2)),
  "aria-valuemax": Number(max.toFixed(2)),
  "aria-valuenow": Number(value.toFixed(2)),
  "aria-valuetext": valueText,
  onKeyDown: (event: KeyboardEvent) => {
    if (event.key === "Home" || event.key === "End") {
      event.preventDefault();
      onMove(event.key === "Home" ? min : max);
      return;
    }
    handleStepKeys(event, (steps) => onMove(value + steps * step));
  },
});
