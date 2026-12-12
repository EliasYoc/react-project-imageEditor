import { Segmented } from "../../../../components/ui/Segmented";
import styles from "./FilterChoice.module.css";

interface FilterChoiceProps {
  label: string;
  value: string;
  /** El texto de cada opción, por su valor, en el orden del panel. */
  options: Readonly<Record<string, string>>;
  onChange: (value: string) => void;
}

/**
 * Un ajuste con varias opciones excluyentes (como por dónde pasan las
 * nubes): su etiqueta, como la de un slider, y debajo las opciones a todo el
 * ancho.
 */
const FilterChoice = ({
  label,
  value,
  options,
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
      items={Object.entries(options).map(([optionValue, optionLabel]) => ({
        value: optionValue,
        label: optionLabel,
      }))}
      className={styles.options}
    />
  </div>
);

export default FilterChoice;
