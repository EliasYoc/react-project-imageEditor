import styles from "./Checkbox.module.css";

export interface CheckboxProps {
  /** Texto visible; también es el nombre accesible de la casilla. */
  label: string;
  isChecked: boolean;
  onChange: (isChecked: boolean) => void;
}

/** Casilla con su texto, con el mismo aspecto que la de ToggleSection. */
export const Checkbox = ({ label, isChecked, onChange }: CheckboxProps) => (
  <label className={styles.checkbox}>
    <input
      type="checkbox"
      checked={isChecked}
      onChange={(event) => onChange(event.target.checked)}
    />
    {label}
  </label>
);
