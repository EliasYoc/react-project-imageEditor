import type { ComponentProps } from "react";
import { rgbaToCss } from "../../../editor/model/color";
import type { Rgba } from "../../../editor/model/types";
import { classNames } from "../../../lib/classNames";
import { Tooltip } from "../Tooltip";
import styles from "./ColorButton.module.css";

export interface ColorButtonProps extends Omit<
  ComponentProps<"button">,
  "color"
> {
  label: string;
  /** null: no hay nada a lo que darle color (el botón se ve vacío). */
  color: Rgba | null;
}

/**
 * Muestra del color actual como botón redondo. Es un <button> real (antes un
 * <div>: no se podía usar con teclado). La transparencia se ve sobre cuadros.
 */
export function ColorButton({
  label,
  color,
  className,
  ...props
}: ColorButtonProps) {
  return (
    <Tooltip label={label}>
      <button
        type="button"
        aria-label={label}
        className={classNames(styles.button, className)}
        {...props}
      >
        <span
          className={styles.swatch}
          style={{ background: color ? rgbaToCss(color) : "transparent" }}
        />
      </button>
    </Tooltip>
  );
}
