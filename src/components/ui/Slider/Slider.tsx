import { useId, useState, type ReactNode } from "react";
import { classNames } from "../../../lib/classNames";
import { SliderBar } from "../SliderBar";
import styles from "./Slider.module.css";

export interface SliderProps {
  /** Texto visible y nombre accesible del control. */
  label: string;
  /** Va junto al texto, p. ej. un icono de ayuda (`InfoTooltip`). */
  labelAction?: ReactNode;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (value: number) => void;
  /** Qué hace un paso del teclado, si no es mover `step` (ver `SliderBar`). */
  onStep?: (steps: number) => void;
  /**
   * Al empezar y al terminar de arrastrarlo (ver `SliderBar`). Mientras
   * dura, el slider lleva `data-dragging`: un `Panel` apartado lo deja a la
   * vista.
   */
  onDraggingChange?: (isDragging: boolean) => void;
  /**
   * Valor para mostrar y para el lector de pantalla (p. ej. "50 %" o
   * "16 px"). Útil cuando `value` es una posición y no el valor real.
   */
  valueText?: string;
  /** Una línea debajo de la barra que explica qué hace el control. */
  description?: string;
  className?: string;
}

/**
 * Slider horizontal con etiqueta y valor encima de su barra (`SliderBar`, de
 * Radix): funciona con ratón, dedo y teclado (flechas, Inicio/Fin,
 * RePág/AvPág) y lo anuncian los lectores de pantalla.
 */
export function Slider({
  label,
  labelAction,
  value,
  min,
  max,
  step = 1,
  onChange,
  onStep,
  onDraggingChange,
  valueText,
  description,
  className,
}: SliderProps) {
  const [isDragging, setIsDragging] = useState(false);
  const descriptionId = useId();

  const changeDragging = (nextIsDragging: boolean) => {
    setIsDragging(nextIsDragging);
    onDraggingChange?.(nextIsDragging);
  };

  return (
    <div
      className={classNames(styles.field, className)}
      data-dragging={isDragging || undefined}
    >
      {labelAction ? (
        <div className={styles.labelRow}>
          <span className={styles.label}>{label}</span>
          {labelAction}
        </div>
      ) : (
        <span className={styles.label}>{label}</span>
      )}
      <output className={styles.value}>{valueText ?? value}</output>
      <SliderBar
        className={styles.bar}
        label={label}
        value={value}
        min={min}
        max={max}
        step={step}
        valueText={valueText}
        describedBy={description ? descriptionId : undefined}
        onChange={onChange}
        onStep={onStep}
        // Solo si a alguien le importa: si no, sin pintar de más al arrastrar.
        onDraggingChange={onDraggingChange && changeDragging}
      />
      {description && (
        <p id={descriptionId} className={styles.description}>
          {description}
        </p>
      )}
    </div>
  );
}
