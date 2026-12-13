import type { ReactNode } from "react";
import { ToggleSection } from "../ToggleSection";
import styles from "./ToggleSectionGroup.module.css";

export interface ToggleSectionGroupItem<Id extends string> {
  id: Id;
  /** Título visible; también es el nombre de su casilla. */
  title: string;
  /** Junto al título, p. ej. un icono de ayuda (ver `ToggleSection`). */
  titleAction?: ReactNode;
  /** Lo que se muestra mientras está activada. */
  content: ReactNode;
}

export interface ToggleSectionGroupProps<Id extends string> {
  /** Nombre accesible del grupo (no se ve: cada casilla lleva el suyo). */
  label: string;
  items: readonly ToggleSectionGroupItem<Id>[];
  /** La sección activada; null = ninguna. */
  activeId: Id | null;
  /** Al marcar una casilla, su id; al desmarcar la activada, null. */
  onChange: (activeId: Id | null) => void;
}

/**
 * Secciones con casilla (`ToggleSection`) en una sola tarjeta, de las que
 * solo una puede estar activada: marcar una desmarca la anterior, y todas
 * pueden quedar desmarcadas. Son casillas y no un grupo de radio porque se
 * puede no elegir ninguna, como en las secciones sueltas.
 */
export function ToggleSectionGroup<Id extends string>({
  label,
  items,
  activeId,
  onChange,
}: ToggleSectionGroupProps<Id>) {
  return (
    <div role="group" aria-label={label} className={styles.group}>
      {items.map((item) => (
        <ToggleSection
          key={item.id}
          title={item.title}
          titleAction={item.titleAction}
          isEnabled={item.id === activeId}
          onToggle={(isEnabled) => onChange(isEnabled ? item.id : null)}
          isGrouped
        >
          {item.content}
        </ToggleSection>
      ))}
    </div>
  );
}
