import type { ReactNode } from "react";
import { classNames } from "../../../lib/classNames";
import styles from "./ToggleSection.module.css";

export interface ToggleSectionProps {
  /** Título visible; también es el nombre de la casilla y de la sección. */
  title: string;
  isEnabled: boolean;
  onToggle: (isEnabled: boolean) => void;
  /**
   * Va junto al título, p. ej. un icono de ayuda (`InfoTooltip`). Queda fuera
   * de la etiqueta de la casilla: tocarlo no la marca ni la desmarca.
   */
  titleAction?: ReactNode;
  /**
   * Dentro de un `ToggleSectionGroup`: sin fondo ni margen propios, los pone
   * el grupo.
   */
  isGrouped?: boolean;
  /** Lo que se muestra mientras la sección está activada. */
  children: ReactNode;
}

/** Sección que se activa con una casilla (contorno, sombra, caja de fondo). */
export const ToggleSection = ({
  title,
  isEnabled,
  onToggle,
  titleAction,
  isGrouped = false,
  children,
}: ToggleSectionProps) => {
  const header = (
    <label className={styles.sectionHeader}>
      <input
        type="checkbox"
        checked={isEnabled}
        onChange={(event) => onToggle(event.target.checked)}
      />
      {title}
    </label>
  );

  return (
    <section
      className={classNames(styles.section, !isGrouped && styles.card)}
      aria-label={title}
    >
      {titleAction ? (
        <div className={styles.titleRow}>
          {header}
          {titleAction}
        </div>
      ) : (
        header
      )}
      {isEnabled && <div className={styles.sectionBody}>{children}</div>}
    </section>
  );
};
