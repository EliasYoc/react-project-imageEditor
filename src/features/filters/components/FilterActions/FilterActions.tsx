import {
  Columns2,
  Maximize,
  Minimize,
  Pause,
  Play,
  RotateCcw,
} from "lucide-react";
import { IconButton } from "../../../../components/ui/Button";
import { isAnimatedFilter } from "../../../../editor/engine/filters/animatedFilters";
import {
  createPhotoFilter,
  hasDefaultSettings,
} from "../../../../editor/engine/filters/definitions";
import type { PhotoFilter } from "../../../../editor/model/types";
import { currentAnimationTime } from "../../../../editor/stage/animationClock";
import { resetComparison } from "../../../../editor/stage/comparisonStore";
import { useFullscreen } from "../../hooks/useFullscreen";
import styles from "./FilterActions.module.css";

interface FilterActionsProps {
  filter: PhotoFilter;
  onChange: (filter: PhotoFilter) => void;
  isComparing: boolean;
  onToggleComparing: () => void;
  /** En el móvil, mientras se compara, el panel se aparta (`useComparison`). */
  isPanelAside: boolean;
}

/**
 * Los botones del filtro: Comparar, Pausar o Reanudar (solo los animados),
 * Restablecer y Pantalla completa (donde exista).
 *
 * - Pausar queda en el documento: se ve y se exporta ese fotograma, y es un
 *   paso del historial. Los filtros quietos no se pausan.
 * - Restablecer devuelve los ajustes de partida y deja de comparar, con la
 *   línea otra vez en el centro.
 */
const FilterActions = ({
  filter,
  onChange,
  isComparing,
  onToggleComparing,
  isPanelAside,
}: FilterActionsProps) => {
  const { canFullscreen, isFullscreen, toggleFullscreen } = useFullscreen();
  const isPaused = filter.pausedAt !== null;

  const togglePause = () =>
    onChange({
      ...filter,
      // Una foto no tiene video: es la hora del reloj de las animaciones.
      pausedAt: isPaused ? null : currentAnimationTime(null),
    });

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
        onClick={togglePause}
      />
      <IconButton icon={RotateCcw} aria-label="Restablecer" onClick={reset} />
      {canFullscreen && (
        <IconButton
          icon={isFullscreen ? Minimize : Maximize}
          aria-label={
            isFullscreen ? "Salir de la pantalla completa" : "Pantalla completa"
          }
          onClick={toggleFullscreen}
        />
      )}
    </div>
  );
};

export default FilterActions;
