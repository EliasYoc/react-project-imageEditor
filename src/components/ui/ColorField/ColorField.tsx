import { useState } from "react";
import { ColorPopover } from "../ColorPopover";
import { rgbaToCss } from "../../../editor/model/color";
import type { Rgba } from "../../../editor/model/types";
import styles from "./ColorField.module.css";

interface ColorFieldProps {
  /** Nombre del botón y del globo, p. ej. "Color del contorno". */
  label: string;
  color: Rgba;
  onChange: (color: Rgba) => void;
  /** Opacidad mínima que deja elegir (ver `ColorPicker`). */
  minAlpha?: number;
}

/**
 * Muestra de color con su nombre, dentro de un panel: abre el selector (con
 * transparencia) en un globo debajo, como los colores del panel Fondo
 * (`ColorPopover`). Igual en escritorio y en el móvil: otra hoja taparía lo
 * que se está editando.
 */
export const ColorField = ({
  label,
  color,
  onChange,
  minAlpha,
}: ColorFieldProps) => {
  const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null);

  return (
    <div className={styles.colorField}>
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
          style={{ background: rgbaToCss(color) }}
          aria-hidden="true"
        />
        {label}
      </button>
      <ColorPopover
        label={label}
        anchor={anchor}
        onClose={() => setAnchor(null)}
        color={color}
        hasAlpha
        minAlpha={minAlpha}
        onChange={onChange}
      />
    </div>
  );
};
