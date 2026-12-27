import { Slot } from "radix-ui";
import type { ComponentProps } from "react";
import { classNames } from "../../../lib/classNames";
import styles from "./Button.module.css";

export interface ButtonProps extends ComponentProps<"button"> {
  size?: "sm" | "md";
  /** `primary`: la acción principal de la pantalla (p. ej. Exportar). */
  variant?: "plain" | "primary" | "danger";
  /** Da su aspecto al hijo en vez de crear un <button>: para un enlace. */
  asChild?: boolean;
}

/**
 * Botón con texto. Es un <button> real: recibe foco con Tab, se activa con
 * Enter/Espacio y los lectores de pantalla lo anuncian como botón (el antiguo
 * GlobalButton era un <div> y no hacía nada de esto). Acepta `ref`, así que
 * sirve de disparador para Radix (`asChild`).
 */
export function Button({
  size = "md",
  variant = "plain",
  type = "button",
  asChild = false,
  className,
  ...props
}: ButtonProps) {
  const buttonClassName = classNames(
    styles.button,
    styles[size],
    variant !== "plain" && styles[variant],
    className
  );
  if (asChild) return <Slot.Root className={buttonClassName} {...props} />;
  return <button type={type} className={buttonClassName} {...props} />;
}
