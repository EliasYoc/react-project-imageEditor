import { Info, type LucideIcon } from "lucide-react";
import { Tooltip as RadixTooltip } from "radix-ui";
import { useState, type ReactNode } from "react";
import { classNames } from "../../../lib/classNames";
import styles from "./Tooltip.module.css";

export interface InfoTooltipProps {
  /** Lo que lee el lector de pantalla en el icono, p. ej. "Sobre Pausar". */
  label: string;
  /** Lo que explica: un texto, que puede llevar un icono delante. */
  children: ReactNode;
  side?: "top" | "bottom" | "left" | "right";
  /** El icono del botón: por defecto, el de información. */
  icon?: LucideIcon;
}

/**
 * Un icono de información con una explicación en un tooltip.
 *
 * A diferencia de `Tooltip`, también se abre al tocarlo: en una pantalla
 * táctil no hay hover, y aquí el texto es lo único que cuenta. Con ratón se
 * abre al pasar por encima; con teclado, al llegar con Tab. Se cierra al
 * tocar fuera o con Escape.
 *
 * Va en su archivo, no en `Tooltip.tsx`, para no entrar en el bundle del
 * inicio con él.
 */
export function InfoTooltip({
  label,
  children,
  side = "bottom",
  icon: Icon = Info,
}: InfoTooltipProps) {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <RadixTooltip.Root open={isOpen} onOpenChange={setIsOpen}>
      <RadixTooltip.Trigger
        asChild
        // Radix cierra el tooltip al pulsar su botón. Con `preventDefault`
        // se salta eso, y el clic o el toque lo abren.
        onPointerDown={(event) => event.preventDefault()}
        onClick={(event) => {
          event.preventDefault();
          setIsOpen(true);
        }}
      >
        <button type="button" className={styles.infoTrigger} aria-label={label}>
          <Icon aria-hidden="true" />
        </button>
      </RadixTooltip.Trigger>
      <RadixTooltip.Portal>
        <RadixTooltip.Content
          className={classNames(styles.content, styles.rich)}
          side={side}
          sideOffset={6}
          collisionPadding={8}
        >
          {children}
        </RadixTooltip.Content>
      </RadixTooltip.Portal>
    </RadixTooltip.Root>
  );
}
