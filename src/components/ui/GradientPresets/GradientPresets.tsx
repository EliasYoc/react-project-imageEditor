import type { CSSProperties } from "react";
import styles from "./GradientPresets.module.css";

/** Lo mínimo que necesita una casilla: su clave y su nombre. */
interface Preset {
  id: string;
  label: string;
}

export interface GradientPresetsProps<T extends Preset> {
  presets: readonly T[];
  /** Cómo se pinta cada preset en su casilla (fondo, texto y manchas lo hacen distinto). */
  toCss: (preset: T) => string;
  /**
   * Ancho mínimo de cada casilla, en px: en la rejilla, decide cuántas caben
   * por fila.
   */
  minSize: number;
  /**
   * Una sola fila que se desplaza en horizontal (se ven cinco casillas y
   * media), en vez de una rejilla que reparte las casillas en filas.
   */
  isScrollable?: boolean;
  onSelect: (preset: T) => void;
}

/**
 * Degradados predefinidos, en una rejilla o en una fila desplazable: cada
 * casilla aplica el suyo al pulsarla.
 */
export function GradientPresets<T extends Preset>({
  presets,
  toCss,
  minSize,
  isScrollable = false,
  onSelect,
}: GradientPresetsProps<T>) {
  return (
    <div
      className={styles.presets}
      style={{ "--preset-min-size": `${minSize}px` } as CSSProperties}
      role="group"
      aria-label="Degradados"
      data-scrollable={isScrollable || undefined}
    >
      {presets.map((preset) => (
        <button
          key={preset.id}
          type="button"
          className={styles.preset}
          style={{ backgroundImage: toCss(preset) }}
          aria-label={preset.label}
          title={preset.label}
          onClick={() => onSelect(preset)}
        />
      ))}
    </div>
  );
}
