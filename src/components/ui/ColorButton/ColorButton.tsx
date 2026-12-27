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
  /** "sm": del tamaño de un IconButton "sm", para barras compactas. */
  size?: "sm" | "md";
  /**
   * "roundedSquare": cuadrado con las esquinas redondeadas (p. ej. el color de
   * una caja, para que no parezca el del texto).
   */
  shape?: "circle" | "roundedSquare";
}

/**
 * Muestra del color actual como botón redondo (o cuadrado redondeado). Es un
 * <button> real (antes un <div>: no se podía usar con teclado). La
 * transparencia se ve sobre cuadros.
 */
export function ColorButton({
  label,
  color,
  size = "md",
  shape = "circle",
  className,
  ...props
}: ColorButtonProps) {
  const swatch = color ? rgbaToCss(color) : "transparent";

  return (
    <Tooltip label={label}>
      <button
        type="button"
        aria-label={label}
        className={classNames(
          styles.button,
          size === "sm" && styles.sm,
          shape === "roundedSquare" && styles.roundedSquare,
          className
        )}
        {...props}
      >
        <span className={styles.swatch} style={{ background: swatch }} />
      </button>
    </Tooltip>
  );
}
