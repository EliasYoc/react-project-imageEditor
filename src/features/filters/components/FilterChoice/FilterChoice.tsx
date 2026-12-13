import {
  Segmented,
  type SegmentedItem,
} from "../../../../components/ui/Segmented";
import styles from "./FilterChoice.module.css";

interface FilterChoiceProps {
  label: string;
  value: string;
  /** Las opciones, en el orden del panel. */
  items: readonly SegmentedItem<string>[];
  /** Opciones apretadas, para que quepan cinco con flecha (ver `Segmented`). */
  isCompact?: boolean;
  onChange: (value: string) => void;
}

/**
 * Un ajuste con varias opciones excluyentes (como por dónde pasan las
 * nubes, o un número por niveles): su etiqueta, como la de un slider, y
 * debajo las opciones a todo el ancho.
 */
const FilterChoice = ({
  label,
  value,
  items,
  isCompact,
  onChange,
}: FilterChoiceProps) => (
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

export default FilterChoice;
