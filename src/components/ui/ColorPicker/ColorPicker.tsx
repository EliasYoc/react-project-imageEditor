import { HexColorInput, RgbColorPicker, RgbaColorPicker } from "react-colorful";
import { hexToRgb, rgbaToCss, rgbaToHex } from "../../../editor/model/color";
import type { Rgba } from "../../../editor/model/types";
import styles from "./ColorPicker.module.css";

export interface ColorPickerProps {
  color: Rgba;
  onChange: (color: Rgba) => void;
  /** Con control de transparencia (si no, el color siempre es opaco). */
  hasAlpha?: boolean;
  /** Muestras rápidas debajo del selector. */
  swatches?: readonly Rgba[];
}

/** Selector de color: área de tono, código hex y muestras rápidas. */
export function ColorPicker({
  color,
  onChange,
  hasAlpha = false,
  swatches = [],
}: ColorPickerProps) {
  // RgbColorPicker compara, campo a campo, el color que recibe con el último
  // que emitió, que no lleva `a`. Si lo recibe con `a`, lo toma por un color
  // nuevo y se reajusta. Al arrastrar con la página ocupada, eso rebotaba
  // entre dos colores hasta que React cortaba con "Maximum update depth
  // exceeded".
  const rgb = { r: color.r, g: color.g, b: color.b };

  return (
    <div className={styles.picker}>
      {hasAlpha ? (
        <RgbaColorPicker color={color} onChange={onChange} />
      ) : (
        <RgbColorPicker
          color={rgb}
          onChange={(nextRgb) => onChange({ ...nextRgb, a: 1 })}
        />
      )}
      <label className={styles.hexField}>
        <span>Hex</span>
        <HexColorInput
          className={styles.hex}
          color={rgbaToHex(color)}
          prefixed
          onChange={(hex) => {
            const rgb = hexToRgb(hex);
            if (rgb) onChange({ ...rgb, a: hasAlpha ? color.a : 1 });
          }}
        />
      </label>
      {swatches.length > 0 && (
        <div
          className={styles.swatches}
          role="group"
          aria-label="Colores rápidos"
        >
          {swatches.map((swatch) => (
            <button
              key={rgbaToCss(swatch)}
              type="button"
              className={styles.swatch}
              style={{ background: rgbaToCss(swatch) }}
              aria-label={`Color ${rgbaToHex(swatch)}`}
              onClick={() =>
                onChange({ ...swatch, a: hasAlpha ? swatch.a : 1 })
              }
            />
          ))}
        </div>
      )}
    </div>
  );
}
