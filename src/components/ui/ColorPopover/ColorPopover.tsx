import { Popover } from "radix-ui";
import { ColorPicker, type ColorPickerProps } from "../ColorPicker";
import { useCountOpenOverlay } from "../openOverlays";
import { OverlayBackdrop } from "../OverlayBackdrop";
import styles from "./ColorPopover.module.css";

export interface ColorPopoverProps extends ColorPickerProps {
  /** Nombre del globo, p. ej. "Color de la parada 2". */
  label: string;
  /**
   * El elemento al que apunta (una parada, una muestra…). Con `null` está
   * cerrado.
   */
  anchor: HTMLElement | null;
  onClose: () => void;
}

/**
 * Selector de color en un globo que apunta a un elemento que ya existe, sin
 * botón propio que lo abra (a diferencia de `ColorControl`). Sale igual en
 * escritorio y en el móvil: dentro de una hoja, otra hoja taparía lo que se
 * está editando.
 *
 * Se cierra con Escape (el foco vuelve al elemento) o tocando fuera. Tocar el
 * propio elemento no lo cierra: así se puede arrastrar una parada con el
 * globo abierto. Por eso `OverlayBackdrop`, que impide que el toque de fuera
 * dibuje en el lienzo y oscurece un poco el panel para que el globo destaque,
 * deja un hueco sobre el elemento: se sigue viendo, sin oscurecer.
 */
export function ColorPopover({
  label,
  anchor,
  onClose,
  ...pickerProps
}: ColorPopoverProps) {
  const isOpen = anchor !== null;
  useCountOpenOverlay(isOpen);

  return (
    <Popover.Root
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <Popover.Anchor virtualRef={{ current: anchor }} />
      <OverlayBackdrop isOpen={isOpen} hole={anchor} isDimmed />
      <Popover.Portal>
        <Popover.Content
          className={styles.popover}
          side="bottom"
          sideOffset={10}
          collisionPadding={12}
          aria-label={label}
          onInteractOutside={(event) => {
            if (anchor?.contains(event.target as Node)) event.preventDefault();
          }}
          onEscapeKeyDown={() => anchor?.focus()}
          // Sin botón que lo abra, Radix no sabría adónde devolver el foco:
          // con Escape ya vuelve al elemento, y al tocar fuera se queda allí.
          onCloseAutoFocus={(event) => event.preventDefault()}
        >
          <ColorPicker {...pickerProps} />
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
