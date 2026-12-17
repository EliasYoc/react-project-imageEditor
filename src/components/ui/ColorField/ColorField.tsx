import { useState, type CSSProperties, type ReactNode } from "react";
import { ColorPopover } from "../ColorPopover";
import type { ColorPickerProps } from "../ColorPicker";
import { rgbaToCss } from "../../../editor/model/color";
import styles from "./ColorField.module.css";

/**
 * Lo del selector pasa tal cual al globo (`minAlpha`, `hasHexInput`,
 * `header`, `footer`…), salvo la transparencia, que aquí siempre está.
 */
interface ColorFieldProps extends Omit<ColorPickerProps, "hasAlpha"> {
  /** Nombre del botón y del globo, p. ej. "Color del contorno". */
  label: string;
  /**
   * Algo junto al nombre, p. ej. un icono de ayuda (`InfoTooltip`). Va fuera
   * del botón: tocarlo no abre el selector.
   */
  labelAction?: ReactNode;
}

/**
 * Muestra de color con su nombre, dentro de un panel: abre el selector (con
 * transparencia) en un globo debajo, como los colores del panel Fondo
 * (`ColorPopover`). Igual en escritorio y en el móvil: otra hoja taparía lo
 * que se está editando.
 */
export const ColorField = ({
  label,
  labelAction,
  ...pickerProps
}: ColorFieldProps) => {
  const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null);

  const button = (
    <button
      type="button"
      className={styles.colorButton}
      aria-haspopup="dialog"
      aria-expanded={anchor !== null}
      // Tocar el botón con el globo abierto lo cierra: el globo no se
      // cierra solo al tocar el elemento al que apunta.
      onClick={(event) => setAnchor(anchor ? null : event.currentTarget)}
    >
      <span
        className={styles.swatch}
        style={
          { "--swatch-color": rgbaToCss(pickerProps.color) } as CSSProperties
        }
        aria-hidden="true"
      />
      {label}
    </button>
  );

  return (
    <div className={styles.colorField}>
      {labelAction ? (
        <div className={styles.labelRow}>
          {button}
          {labelAction}
        </div>
      ) : (
        button
      )}
      <ColorPopover
        label={label}
        anchor={anchor}
        onClose={() => setAnchor(null)}
        hasAlpha
        {...pickerProps}
      />
    </div>
  );
};
