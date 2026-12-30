import { useEffect, useState, type ReactNode } from "react";
import { HexColorInput, RgbColorPicker, RgbaColorPicker } from "react-colorful";
import { hexToRgb, rgbaToCss, rgbaToHex } from "../../../editor/model/color";
import type { Rgba } from "../../../editor/model/types";
import styles from "./ColorPicker.module.css";

export interface ColorPickerProps {
  color: Rgba;
  onChange: (color: Rgba) => void;
  /** Con control de transparencia (si no, el color siempre es opaco). */
  hasAlpha?: boolean;
  /**
   * Opacidad mínima (de 0 a 1) con `hasAlpha`: la barra de transparencia no
   * baja de ahí (el punto se para en ella).
   */
  minAlpha?: number;
  /** Opacidad máxima con `hasAlpha`, igual que la mínima. */
  maxAlpha?: number;
  /** Con el campo «Hex» para escribir el código del color (por defecto, sí). */
  hasHexInput?: boolean;
  /** Muestras rápidas debajo del selector. */
  swatches?: readonly Rgba[];
  /**
   * Con `hasAlpha`, tocar una muestra conserva la transparencia que hay en
   * vez de poner la de la muestra.
   */
  swatchesKeepAlpha?: boolean;
  /**
   * Al empezar y al terminar de arrastrar en el área de color o en sus
   * barras. Mientras dura, el área lleva `data-dragging`: un `Panel`
   * apartado (`setAdjusting`) la deja a la vista.
   */
  onDraggingChange?: (isDragging: boolean) => void;
  /**
   * Contenido de quien usa el selector, arriba y abajo de él (p. ej. una
   * casilla o un texto de ayuda), con la misma separación que sus partes. El
   * selector no sabe qué es: lo decide la feature, y llega igual a través de
   * `ColorControl`, `ColorPopover` y `ColorField`.
   */
  header?: ReactNode;
  footer?: ReactNode;
}

interface HexFieldProps {
  color: Rgba;
  /** El color escrito, sin transparencia. */
  onChange: (rgb: Pick<Rgba, "r" | "g" | "b">) => void;
}

/**
 * El campo «Hex». Con tres dígitos ya hay un color (`#336`), y su forma larga
 * (`#333366`) no se puede poner aún en el campo: ocuparía el sitio de los que
 * faltan por escribir. Hasta salir de él se ve lo escrito, si es ese color.
 */
const HexField = ({ color, onChange }: HexFieldProps) => {
  const [typedHex, setTypedHex] = useState("");
  const hex = rgbaToHex(color);
  const typedRgb = hexToRgb(typedHex);
  const isTypedColor = typedRgb !== null && rgbaToHex(typedRgb) === hex;

  return (
    <label className={styles.hexField}>
      <span>Hex</span>
      <HexColorInput
        className={styles.hex}
        color={isTypedColor ? typedHex : hex}
        prefixed
        onChange={(nextHex) => {
          const rgb = hexToRgb(nextHex);
          if (!rgb) return;
          setTypedHex(nextHex);
          onChange(rgb);
        }}
        onBlur={() => setTypedHex("")}
      />
    </label>
  );
};

/** Selector de color: área de tono, código hex y muestras rápidas. */
export function ColorPicker({
  color,
  onChange,
  hasAlpha = false,
  minAlpha = 0,
  maxAlpha = 1,
  hasHexInput = true,
  swatches = [],
  swatchesKeepAlpha = false,
  onDraggingChange,
  header,
  footer,
}: ColorPickerProps) {
  const [isDragging, setIsDragging] = useState(false);
  const withAlphaInRange = (next: Rgba): Rgba => ({
    ...next,
    a: Math.min(maxAlpha, Math.max(minAlpha, next.a)),
  });

  const chooseSwatch = (swatch: Rgba) => {
    if (!hasAlpha) return onChange({ ...swatch, a: 1 });
    // Con el color invisible (0 %) se usa la de la muestra: si no, tocarla
    // parecería no hacer nada.
    const alpha = swatchesKeepAlpha && color.a > 0 ? color.a : swatch.a;
    onChange(withAlphaInRange({ ...swatch, a: alpha }));
  };

  // react-colorful no avisa de cuándo se suelta: se escucha en la ventana,
  // porque el dedo puede soltarse fuera del área. Al desmontarse a mitad de
  // un arrastre (p. ej. al deshacer), también se avisa del final.
  useEffect(() => {
    if (!isDragging || !onDraggingChange) return;
    const stopDragging = () => setIsDragging(false);
    window.addEventListener("pointerup", stopDragging);
    window.addEventListener("pointercancel", stopDragging);
    onDraggingChange(true);
    return () => {
      window.removeEventListener("pointerup", stopDragging);
      window.removeEventListener("pointercancel", stopDragging);
      onDraggingChange(false);
    };
  }, [isDragging, onDraggingChange]);

  // RgbColorPicker compara, campo a campo, el color que recibe con el último
  // que emitió, que no lleva `a`. Si lo recibe con `a`, lo toma por un color
  // nuevo y se reajusta. Al arrastrar con la página ocupada, eso rebotaba
  // entre dos colores hasta que React cortaba con "Maximum update depth
  // exceeded".
  const rgb = { r: color.r, g: color.g, b: color.b };

  return (
    <div className={styles.picker}>
      {header}
      <div
        data-dragging={isDragging || undefined}
        // Solo si a alguien le importa: si no, sin pintar de más al arrastrar.
        onPointerDown={onDraggingChange && (() => setIsDragging(true))}
      >
        {hasAlpha ? (
          <RgbaColorPicker
            color={color}
            onChange={(next) => onChange(withAlphaInRange(next))}
          />
        ) : (
          <RgbColorPicker
            color={rgb}
            onChange={(nextRgb) => onChange({ ...nextRgb, a: 1 })}
          />
        )}
      </div>
      {hasHexInput && (
        <HexField
          color={color}
          onChange={(rgb) => onChange({ ...rgb, a: hasAlpha ? color.a : 1 })}
        />
      )}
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
              onClick={() => chooseSwatch(swatch)}
            />
          ))}
        </div>
      )}
      {footer}
    </div>
  );
}
