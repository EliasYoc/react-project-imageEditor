import { Switch } from "radix-ui";
import { useId } from "react";
import styles from "./SwitchRow.module.css";

export interface SwitchRowProps {
  label: string;
  /** Una línea más pequeña bajo la etiqueta, que explica qué hace. */
  hint?: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
}

/**
 * Un interruptor (`Switch` de Radix) con su etiqueta a la izquierda: tocar
 * la etiqueta también lo cambia.
 */
export const SwitchRow = ({
  label,
  hint,
  checked,
  onCheckedChange,
}: SwitchRowProps) => {
  const id = useId();
  return (
    <div className={styles.row}>
      <label htmlFor={id} className={styles.text}>
        <span>{label}</span>
        {hint && <span className={styles.hint}>{hint}</span>}
      </label>
      <Switch.Root
        id={id}
        className={styles.switch}
        checked={checked}
        onCheckedChange={onCheckedChange}
      >
        <Switch.Thumb className={styles.thumb} />
      </Switch.Root>
    </div>
  );
};
