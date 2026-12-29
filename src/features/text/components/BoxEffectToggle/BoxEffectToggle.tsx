import type { LucideIcon } from "lucide-react";
import { IconButton } from "../../../../components/ui/Button";
import { ToolbarButton } from "../../../../components/ui/Toolbar";
import styles from "./BoxEffectToggle.module.css";

export interface BoxEffectToggleProps {
  icon: LucideIcon;
  label: string;
  isActive: boolean;
  /**
   * No se puede usar ahora. Se ve desactivado (`aria-disabled`, no
   * `disabled`), pero recibe el clic: `onClick` explica por qué.
   */
  isUnavailable: boolean;
  onClick: () => void;
}

/**
 * Botón de un efecto de la caja de fondo en la barra del texto seleccionado
 * («Fondo líquido» y «Fondo desenfocado»). Mientras está activo, su fondo se
 * resalta y el icono se ve blanco.
 */
const BoxEffectToggle = ({
  icon,
  label,
  isActive,
  isUnavailable,
  onClick,
}: BoxEffectToggleProps) => (
  <ToolbarButton>
    <IconButton
      size="sm"
      icon={icon}
      aria-label={label}
      aria-pressed={isActive}
      aria-disabled={isUnavailable || undefined}
      className={styles.toggle}
      onClick={onClick}
    />
  </ToolbarButton>
);

export default BoxEffectToggle;
