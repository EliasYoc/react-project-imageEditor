import { Columns2, Pause, Play } from "lucide-react";
import { IconButton } from "../../../../components/ui/Button";
import { ResetButton } from "../../../../components/ui/ResetButton";
import { InfoTooltip } from "../../../../components/ui/Tooltip";
import { isAnimatedFilter } from "../../../../editor/engine/filters/animatedFilters";
import {
  createPhotoFilter,
  hasDefaultSettings,
} from "../../../../editor/engine/filters/definitions";
import type { PhotoFilter } from "../../../../editor/model/types";
import { resetComparison } from "../../../../editor/stage/comparisonStore";
import styles from "./FilterActions.module.css";

interface FilterActionsProps {
  filter: PhotoFilter;
  onChange: (filter: PhotoFilter) => void;
  isComparing: boolean;
  onToggleComparing: () => void;
  onTogglePause: () => void;
  /** En el móvil, mientras se compara, el panel se aparta (`useComparison`). */
  isPanelAside: boolean;
}

/**
 * Los botones del filtro: Comparar, Pausar o Reanudar (solo los animados) y
 * Restablecer, y un icono de información que explica cómo se descarga un
 * filtro en pausa.
 *
 * - Pausar queda en el documento: se ve y se exporta ese fotograma, y es un
 *   paso del historial. Los filtros quietos no se pausan.
 * - Restablecer (tras confirmarlo en un diálogo) devuelve los ajustes de
 *   partida y deja de comparar, con la línea otra vez en el centro.
 */
const FilterActions = ({
  filter,
  onChange,
  isComparing,
  onToggleComparing,
  onTogglePause,
  isPanelAside,
}: FilterActionsProps) => {
  const isPaused = filter.pausedAt !== null;

  const reset = () => {
    resetComparison();
    if (!hasDefaultSettings(filter)) {
      onChange(createPhotoFilter(filter.id, filter.pausedAt));
    }
  };

  return (
    <div className={styles.actions}>
      <IconButton
        icon={Columns2}
        aria-label="Comparar"
        aria-pressed={isComparing}
        onClick={onToggleComparing}
        // Lo único del panel que queda a la vista al apartarse.
        data-dragging={isPanelAside || undefined}
      />
      <IconButton
        icon={isPaused ? Play : Pause}
        aria-label={isPaused ? "Reanudar" : "Pausar"}
        disabled={!isAnimatedFilter(filter.id)}
        onClick={onTogglePause}
      />
      <ResetButton confirmTitle="¿Restablecer el filtro?" onReset={reset} />
      <InfoTooltip label="Sobre Pausar">
        <Pause aria-hidden="true" />
        <span>
          En los filtros animados, si pausas en un punto específico, entonces
          cuando llegues a exportar solo podrás descargar como imagen.
        </span>
      </InfoTooltip>
    </div>
  );
};

export default FilterActions;
