import { useState } from "react";
import { ColorButton, type ColorButtonProps } from "../ColorButton";
import { ColorPicker, type ColorPickerProps } from "../ColorPicker";
import { ResponsivePopover } from "../ResponsivePopover";
import { ToolbarButton } from "../Toolbar";

export interface ColorControlProps extends ColorPickerProps {
  /** Nombre del botón y título del selector, p. ej. "Color del pincel". */
  label: string;
  disabled?: boolean;
  /** El botón entra en el recorrido con flechas de la `Toolbar` que lo contiene. */
  isToolbarItem?: boolean;
  /** Tamaño del botón (ver `ColorButton`). */
  size?: ColorButtonProps["size"];
  /** Forma del botón (ver `ColorButton`). */
  shape?: ColorButtonProps["shape"];
}

/**
 * Botón de color que abre su selector: en escritorio, un globo encima del
 * botón; en el móvil, una hoja inferior (`ResponsivePopover`).
 */
export function ColorControl({
  label,
  disabled = false,
  isToolbarItem = false,
  size,
  shape,
  ...pickerProps
}: ColorControlProps) {
  const [isOpen, setIsOpen] = useState(false);
  const button = (
    <ColorButton
      label={label}
      size={size}
      shape={shape}
      color={disabled ? null : pickerProps.color}
      disabled={disabled}
    />
  );

  return (
    <ResponsivePopover
      label={label}
      open={isOpen && !disabled}
      onOpenChange={setIsOpen}
      trigger={isToolbarItem ? <ToolbarButton>{button}</ToolbarButton> : button}
    >
      <ColorPicker {...pickerProps} />
    </ResponsivePopover>
  );
}
