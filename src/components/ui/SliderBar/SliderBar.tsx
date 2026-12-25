import { Slider } from "radix-ui";
import { useEffect, useRef } from "react";
import { classNames } from "../../../lib/classNames";
import { handleStepKeys } from "../sliderKeys";
import styles from "./SliderBar.module.css";

export interface SliderBarProps {
  /** Nombre accesible: la barra no lleva texto visible. */
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (value: number) => void;
  /**
   * Qué hace un paso del teclado (1 con una flecha, 10 con RePág, y negativos
   * hacia abajo), si no es mover `step`: p. ej., en una escala que no es
   * lineal.
   */
  onStep?: (steps: number) => void;
  /** Se llama al soltar la barra (el dedo, el ratón o una tecla). */
  onCommit?: () => void;
  /**
   * Al empezar y al terminar de arrastrar con el ratón o el dedo. Con el
   * teclado no se llama: cada tecla es un cambio suelto, no un arrastre.
   */
  onDraggingChange?: (isDragging: boolean) => void;
  /** Valor para el lector de pantalla (p. ej. "50 %" o "0:12 de 1:30"). */
  valueText?: string;
  /** `id` del texto que explica el control, para el lector de pantalla. */
  describedBy?: string;
  /**
   * Dónde va la barra y su `touch-action`: cada sitio pone los suyos. La
   * barra solo se ocupa de su aspecto (pista de 6 px y pulgar blanco).
   */
  className?: string;
}

/**
 * Barra de un slider horizontal de Radix, sin etiqueta ni valor visibles:
 * pista de 6 px, pulgar blanco y un área de 28 px de alto cómoda para el
 * dedo. Funciona con ratón, dedo y teclado. `Slider` le añade la etiqueta y
 * el valor.
 */
export function SliderBar({
  label,
  value,
  min,
  max,
  step = 1,
  onChange,
  onStep,
  onCommit,
  onDraggingChange,
  valueText,
  describedBy,
  className,
}: SliderBarProps) {
  const isDraggingRef = useRef(false);
  // El último `onDraggingChange`, para avisar al desmontar sin volver a
  // suscribir el efecto en cada render.
  const onDraggingChangeRef = useRef(onDraggingChange);
  useEffect(() => {
    onDraggingChangeRef.current = onDraggingChange;
  });

  const setDragging = (isDragging: boolean) => {
    if (isDraggingRef.current === isDragging) return;
    isDraggingRef.current = isDragging;
    onDraggingChangeRef.current?.(isDragging);
  };

  // Si la barra desaparece a medio arrastre, el arrastre termina.
  useEffect(
    () => () => {
      if (isDraggingRef.current) onDraggingChangeRef.current?.(false);
    },
    []
  );

  return (
    <Slider.Root
      className={classNames(styles.root, className)}
      min={min}
      max={max}
      step={step}
      value={[value]}
      onValueChange={([next]) => onChange(next)}
      onValueCommit={onCommit}
      onKeyDown={onStep && ((event) => handleStepKeys(event, onStep))}
      // Radix captura el puntero al apretar: el arrastre acaba al soltarlo
      // o al perderlo.
      onPointerDown={() => setDragging(true)}
      onPointerUp={() => setDragging(false)}
      onLostPointerCapture={() => setDragging(false)}
    >
      <Slider.Track className={styles.track}>
        <Slider.Range className={styles.range} />
      </Slider.Track>
      <Slider.Thumb
        className={styles.thumb}
        aria-label={label}
        aria-valuetext={valueText}
        aria-describedby={describedBy}
      />
    </Slider.Root>
  );
}
