import { Tooltip as RadixTooltip } from "radix-ui";
import { useState, type ReactElement, type ReactNode } from "react";
import { classNames } from "../../../lib/classNames";
import styles from "./Tooltip.module.css";

export interface PinnedTooltipProps {
  /** Lo que avisa. */
  text: ReactNode;
  /** Mientras sea `true`, el aviso está abierto. */
  isOpen: boolean;
  side?: "top" | "bottom" | "left" | "right";
  /** Un único elemento que acepte ref y props (un botón). */
  children: ReactElement;
}

/**
 * Un aviso con el aspecto de un tooltip que no depende del ratón ni del dedo:
 * está abierto mientras `isOpen` sea `true`. El botón al que apunta lo
 * anuncia como su descripción.
 *
 * - No recibe toques: pasan a lo que tenga debajo. Si no, tocarlo contaría
 *   como tocar fuera del panel que lo contiene, y el panel se cerraría.
 * - Escape lo oculta hasta que vuelva a abrirse. Mientras está abierto, el
 *   Escape le llega a él antes que al panel (lo decide Radix).
 * - Sigue a su botón en cada fotograma: así acompaña al panel mientras este
 *   entra o sale deslizándose. Si el botón queda fuera de la vista (al
 *   desplazar el panel), se oculta.
 *
 * Va en su archivo, no en `Tooltip.tsx`, para no entrar en el bundle del
 * inicio con él.
 */
export function PinnedTooltip({
  text,
  isOpen,
  side = "bottom",
  children,
}: PinnedTooltipProps) {
  const [isDismissed, setIsDismissed] = useState(false);
  // Al cerrarse, se olvida el Escape: la próxima vez vuelve a salir.
  if (!isOpen && isDismissed) setIsDismissed(false);

  return (
    <RadixTooltip.Root open={isOpen && !isDismissed}>
      <RadixTooltip.Trigger asChild>{children}</RadixTooltip.Trigger>
      <RadixTooltip.Portal>
        <RadixTooltip.Content
          className={classNames(styles.content, styles.rich, styles.pinned)}
          side={side}
          sideOffset={6}
          collisionPadding={8}
          updatePositionStrategy="always"
          hideWhenDetached
          onEscapeKeyDown={() => setIsDismissed(true)}
        >
          {text}
        </RadixTooltip.Content>
      </RadixTooltip.Portal>
    </RadixTooltip.Root>
  );
}
