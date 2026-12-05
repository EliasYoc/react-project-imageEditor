import type { CSSProperties } from "react";
import styles from "./GradientPresets.module.css";

/** Lo mínimo que necesita una casilla: su clave y su nombre. */
interface Preset {
  id: string;
  label: string;
}

/**
 * Rejilla, o fila desplazable. Solo la fila admite grupos: en la rejilla, las
 * filas las reparte el ancho y un título no sabría dónde ir.
 */
type Layout<T> =
  | { isScrollable?: false; groupOf?: never }
  | {
      /**
       * Una sola fila que se desplaza en horizontal (se ven cinco casillas y
       * media), en vez de una rejilla que reparte las casillas en filas.
       */
      isScrollable: true;
      /**
       * Título del grupo de cada preset (p. ej. su forma): sale encima de la
       * primera casilla del grupo. Los presets de un grupo tienen que ir
       * seguidos.
       */
      groupOf?: (preset: T) => string;
    };

export type GradientPresetsProps<T extends Preset> = Layout<T> & {
  presets: readonly T[];
  /** Cómo se pinta cada preset en su casilla (fondo, texto y manchas lo hacen distinto). */
  toCss: (preset: T) => string;
  /**
   * Ancho mínimo de cada casilla, en px: en la rejilla, decide cuántas caben
   * por fila.
   */
  minSize: number;
  onSelect: (preset: T) => void;
};

interface PresetGroup {
  title: string;
  /** Índice de su primera casilla en la fila. */
  start: number;
  size: number;
}

/** Junta los presets seguidos con el mismo título. */
const groupPresets = <T,>(
  presets: readonly T[],
  groupOf: (preset: T) => string
): PresetGroup[] => {
  const groups: PresetGroup[] = [];
  presets.forEach((preset, index) => {
    const title = groupOf(preset);
    const last = groups.at(-1);
    if (last?.title === title) last.size += 1;
    else groups.push({ title, start: index, size: 1 });
  });
  return groups;
};

/**
 * Degradados predefinidos, en una rejilla o en una fila desplazable: cada
 * casilla aplica el suyo al pulsarla.
 */
export function GradientPresets<T extends Preset>({
  presets,
  toCss,
  minSize,
  isScrollable = false,
  groupOf,
  onSelect,
}: GradientPresetsProps<T>) {
  const groups = groupOf ? groupPresets(presets, groupOf) : null;

  const renderPreset = (preset: T, index: number) => (
    <button
      key={preset.id}
      type="button"
      className={styles.preset}
      // Con grupos, cada casilla va en su columna de la segunda fila.
      style={{
        backgroundImage: toCss(preset),
        gridColumn: groups ? index + 1 : undefined,
      }}
      aria-label={preset.label}
      title={preset.label}
      onClick={() => onSelect(preset)}
    />
  );

  return (
    <div
      className={styles.presets}
      style={{ "--preset-min-size": `${minSize}px` } as CSSProperties}
      role="group"
      aria-label="Degradados"
      data-scrollable={isScrollable || undefined}
      data-grouped={groups ? true : undefined}
    >
      {groups
        ? // El título va justo antes de sus casillas: así se lee en orden.
          groups.map(({ title, start, size }) => [
            <span
              key={`title:${title}`}
              className={styles.groupTitle}
              style={{ gridColumn: `${start + 1} / span ${size}` }}
            >
              {title}
            </span>,
            ...presets
              .slice(start, start + size)
              .map((preset, offset) => renderPreset(preset, start + offset)),
          ])
        : presets.map(renderPreset)}
    </div>
  );
}
