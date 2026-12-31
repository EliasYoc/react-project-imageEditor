import { Segmented, type SegmentedItem } from "../Segmented";
import styles from "./ChoiceField.module.css";

export interface ChoiceFieldProps<T extends string> {
  label: string;
  value: T;
  /** Las opciones, en el orden en que se ven. */
  items: readonly SegmentedItem<T>[];
  /** Opciones apretadas, para que quepan cinco con flecha (ver `Segmented`). */
  isCompact?: boolean;
  onChange: (value: T) => void;
}

/**
 * Un ajuste con varias opciones excluyentes (como por dónde pasan las nubes de
 * un filtro, o la velocidad de una animación): su etiqueta, como la de un
 * slider, y debajo las opciones a todo el ancho.
 */
export const ChoiceField = <T extends string>({
  label,
  value,
  items,
  isCompact,
  onChange,
}: ChoiceFieldProps<T>) => (
  <div className={styles.field}>
    <span className={styles.label} aria-hidden="true">
      {label}
    </span>
    <Segmented
      label={label}
      size="sm"
      value={value}
      onChange={onChange}
      items={items}
      isCompact={isCompact}
      className={styles.options}
    />
  </div>
);
