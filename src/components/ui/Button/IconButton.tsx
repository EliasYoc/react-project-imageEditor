import type { ComponentProps, ComponentType } from "react";
import { classNames } from "../../../lib/classNames";
import { Tooltip, type TooltipProps } from "../Tooltip";
import styles from "./Button.module.css";

/** Un icono de lucide-react (o un componente SVG con las mismas props). */
export type IconComponent = ComponentType<{
  "aria-hidden"?: boolean | "true" | "false";
  className?: string;
}>;

export interface IconButtonProps extends Omit<
  ComponentProps<"button">,
  "children"
> {
  icon: IconComponent;
  /**
   * Obligatorio: el botón solo muestra un icono, así que esto es lo que lee
   * un lector de pantalla. También es el texto del tooltip (salvo `title`).
   */
  "aria-label": string;
  /** Atajo de teclado que se muestra en el tooltip, p. ej. "Ctrl+Z". */
  shortcut?: string;
  tooltipSide?: TooltipProps["side"];
  /**
   * `md` (por defecto): 45 × 45 px, el tamaño mínimo cómodo para tocar.
   * `sm`: 32 × 32 px, para barras compactas.
   */
  size?: "sm" | "md";
  /**
   * Un aviso pequeño, en ámbar, en la esquina del botón. Solo se ve: lo que
   * significa tiene que decirlo también `aria-label`.
   */
  badge?: IconComponent;
}

const SIZE_CLASS: Record<NonNullable<IconButtonProps["size"]>, string> = {
  sm: styles.iconSm,
  md: styles.iconMd,
};

/**
 * Botón redondo de solo icono, de dos tamaños (`size`).
 *
 * Con ratón muestra un tooltip con su nombre y su atajo. Acepta `ref` y
 * cualquier prop de `<button>`, así que puede ser el disparador de un menú,
 * un panel o un selector de Radix (`asChild`).
 */
export function IconButton({
  icon: Icon,
  type = "button",
  className,
  title,
  shortcut,
  tooltipSide,
  size = "md",
  badge: Badge,
  ...props
}: IconButtonProps) {
  return (
    <Tooltip
      label={title ?? props["aria-label"]}
      shortcut={shortcut}
      side={tooltipSide}
    >
      <button
        type={type}
        className={classNames(styles.button, SIZE_CLASS[size], className)}
        {...props}
      >
        <Icon aria-hidden="true" />
        {Badge && (
          <span className={styles.badge}>
            <Badge aria-hidden="true" />
          </span>
        )}
      </button>
    </Tooltip>
  );
}
