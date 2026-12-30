import { useId, type ReactNode } from "react";
import { classNames } from "../../../lib/classNames";
import type { IconComponent } from "../Button";
import styles from "./ToggleSection.module.css";

export interface ToggleSectionProps {
  /** Título visible; también es el nombre de la casilla y de la sección. */
  title: string;
  /**
   * Delante del título: el del botón de una barra que hace lo mismo, para que
   * se relacionen (solo a la vista; el nombre es el título).
   */
  icon?: IconComponent;
  isEnabled: boolean;
  onToggle: (isEnabled: boolean) => void;
  /**
   * Va junto al título, p. ej. un icono de ayuda (`InfoTooltip`). Queda fuera
   * de la etiqueta de la casilla: tocarlo no la marca ni la desmarca.
   */
  titleAction?: ReactNode;
  /**
   * Por qué no se puede activar ahora: la casilla se ve desactivada y esto
   * sale debajo, en vez del contenido.
   */
  unavailableReason?: string | null;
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
  icon: Icon,
  isEnabled,
  onToggle,
  titleAction,
  unavailableReason = null,
  isGrouped = false,
  children,
}: ToggleSectionProps) => {
  const reasonId = useId();
  const isUnavailable = unavailableReason !== null;
  const header = (
    <label
      className={classNames(
        styles.sectionHeader,
        isUnavailable && styles.unavailable
      )}
    >
      <input
        type="checkbox"
        checked={isEnabled}
        disabled={isUnavailable}
        aria-describedby={isUnavailable ? reasonId : undefined}
        onChange={(event) => onToggle(event.target.checked)}
      />
      {Icon && <Icon aria-hidden="true" className={styles.icon} />}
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
      {isUnavailable && (
        <p id={reasonId} className={styles.reason}>
          {unavailableReason}
        </p>
      )}
      {isEnabled && !isUnavailable && (
        <div className={styles.sectionBody}>{children}</div>
      )}
    </section>
  );
};
