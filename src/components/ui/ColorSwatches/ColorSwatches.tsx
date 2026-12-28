import { ToggleGroup } from "radix-ui";
import { classNames } from "../../../lib/classNames";
import styles from "./ColorSwatches.module.css";

export interface ColorSwatchesProps<T extends number> {
  /** El id del título del grupo, para el lector de pantalla. */
  labelledBy: string;
  /** Los colores, en orden, con su nombre para el lector de pantalla. */
  swatches: readonly { value: T; name: string; background: string }[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
}

/**
 * Una fila de círculos de color en la que se elige uno. Es un grupo de radio:
 * se pasa de uno a otro con las flechas.
 */
export const ColorSwatches = <T extends number>({
  labelledBy,
  swatches,
  value,
  onChange,
  className,
}: ColorSwatchesProps<T>) => (
  <ToggleGroup.Root
    type="single"
    aria-labelledby={labelledBy}
    className={classNames(styles.swatches, className)}
    value={String(value)}
    // Volver a pulsar el elegido no lo deselecciona (llegaría "").
    onValueChange={(next) => {
      const picked = swatches.find((swatch) => String(swatch.value) === next);
      if (picked) onChange(picked.value);
    }}
  >
    {swatches.map((swatch) => (
      <ToggleGroup.Item
        key={swatch.value}
        value={String(swatch.value)}
        aria-label={swatch.name}
        className={styles.swatch}
        style={{ background: swatch.background }}
      />
    ))}
  </ToggleGroup.Root>
);
