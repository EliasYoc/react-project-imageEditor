import type { KeyboardEvent } from "react";

const DIRECTION_OF_KEY: Partial<Record<string, 1 | -1>> = {
  ArrowUp: 1,
  ArrowRight: 1,
  PageUp: 1,
  ArrowDown: -1,
  ArrowLeft: -1,
  PageDown: -1,
};

/**
 * Las teclas que mueven un slider, para uno que decide cuánto cambia su valor
 * con cada paso. Los pasos son los de Radix: uno con las flechas y diez con
 * RePág, AvPág o Mayús + flecha. Va en el `onKeyDown` de su `Slider.Root`:
 * con la tecla ya usada, Radix no lo mueve.
 */
export const handleStepKeys = (
  event: KeyboardEvent,
  onStep: (steps: number) => void
) => {
  const direction = DIRECTION_OF_KEY[event.key];
  if (!direction) return;
  event.preventDefault();
  const isLongStep = event.shiftKey || event.key.startsWith("Page");
  onStep(direction * (isLongStep ? 10 : 1));
};
