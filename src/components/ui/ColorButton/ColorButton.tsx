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
  /** Un degradado en CSS: si lo hay, el círculo lo muestra en vez del color. */
  gradientCss?: string;
  /** "sm": del tamaño de un IconButton "sm", para barras compactas. */
  size?: "sm" | "md";
}

/**
 * Muestra del color actual como botón redondo. Es un <button> real (antes un
 * <div>: no se podía usar con teclado). La transparencia se ve sobre cuadros.
 */
export function ColorButton({
  label,
  color,
  gradientCss,
  size = "md",
  className,
  ...props
}: ColorButtonProps) {
  const swatch = gradientCss ?? (color ? rgbaToCss(color) : "transparent");

  return (
    <Tooltip label={label}>
      <button
        type="button"
        aria-label={label}
        className={classNames(
          styles.button,
          size === "sm" && styles.sm,
          className
        )}
        {...props}
      >
        <span className={styles.swatch} style={{ background: swatch }} />
      </button>
    </Tooltip>
  );
}
