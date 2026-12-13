import { Popover, Slot } from "radix-ui";
import type { ReactElement, ReactNode } from "react";
import { DESKTOP_QUERY, useMediaQuery } from "../../../hooks/useMediaQuery";
import { useCountOpenOverlay } from "../openOverlays";
import { OverlayBackdrop } from "../OverlayBackdrop";
import { Panel } from "../Panel";
import styles from "./ResponsivePopover.module.css";

export interface ResponsivePopoverProps {
  /** Nombre del globo y título de la hoja, p. ej. "Color del pincel". */
  label: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /**
   * El botón que lo abre. Recibe las props para abrirlo (y el `ref`), así que
   * tiene que pasárselas a su <button>, como `ColorButton`.
   */
  trigger: ReactElement;
  children: ReactNode;
}

/**
 * Un botón que abre su contenido: en escritorio, un globo encima del botón
 * (Popover de Radix); en el móvil, una hoja inferior (`Panel`), con más
 * espacio para el dedo.
 *
 * El globo no es modal: lleva `OverlayBackdrop` para que el toque que lo
 * cierra no dibuje en el lienzo. La hoja ya tapa el lienzo.
 */
export function ResponsivePopover({
  label,
  open,
  onOpenChange,
  trigger,
  children,
}: ResponsivePopoverProps) {
  const isDesktop = useMediaQuery(DESKTOP_QUERY);
  // En el móvil ya lo cuenta el `Panel`.
  useCountOpenOverlay(isDesktop && open);

  if (isDesktop) {
    return (
      <Popover.Root open={open} onOpenChange={onOpenChange}>
        <Popover.Trigger asChild>{trigger}</Popover.Trigger>
        <OverlayBackdrop isOpen={open} />
        <Popover.Portal>
          <Popover.Content
            className={styles.popover}
            side="top"
            sideOffset={10}
            collisionPadding={12}
            aria-label={label}
          >
            {children}
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
    );
  }

  return (
    <>
      {/* `Slot` le pasa al botón cómo abrir la hoja, como hace `Popover.Trigger`. */}
      <Slot.Root aria-haspopup="dialog" onClick={() => onOpenChange(true)}>
        {trigger}
      </Slot.Root>
      <Panel open={open} onOpenChange={onOpenChange} title={label}>
        {children}
      </Panel>
    </>
  );
}
