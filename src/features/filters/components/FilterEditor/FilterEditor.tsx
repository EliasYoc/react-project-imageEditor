import { useEffect, useId, useState } from "react";
import {
  isAnimatedFilter,
  isFilterMoving,
} from "../../../../editor/engine/filters/animatedFilters";
import {
  PHOTO_FILTERS,
  PHOTO_FILTER_IDS,
} from "../../../../editor/engine/filters/definitions";
import { canPaintFilters } from "../../../../editor/engine/filters/filterWebGl";
import {
  keepAnimationsRunning,
  pauseAnimations,
} from "../../../../editor/stage/animationClock";
import type {
  PhotoFilter,
  PhotoFilterId,
} from "../../../../editor/model/types";
import { useIsAdjusting } from "../../../../components/ui/adjusting";
import { Kbd } from "../../../../components/ui/Kbd";
import {
  DESKTOP_QUERY,
  HOVER_QUERY,
  useMediaQuery,
} from "../../../../hooks/useMediaQuery";
import { NO_WEBGL_MESSAGE } from "../../constants/filters";
import { useComparison } from "../../hooks/useComparison";
import { useFilterShortcuts } from "../../hooks/useFilterShortcuts";
import { FILTER_KEYS } from "../../utils/getFilterShortcut";
import { togglePaused } from "../../utils/togglePaused";
import ComparisonOverlay from "../ComparisonOverlay/ComparisonOverlay";
import FilterActions from "../FilterActions/FilterActions";
import FilterPicker from "../FilterPicker/FilterPicker";
import FilterSettings from "../FilterSettings/FilterSettings";
import styles from "./FilterEditor.module.css";

interface FilterEditorProps {
  filter: PhotoFilter;
  /** La foto del documento (la copia del lienzo). */
  photo: HTMLCanvasElement;
  /** Cada filtro con sus últimos ajustes (ver `useFilterMemory`). */
  filterOf: (id: PhotoFilterId) => PhotoFilter;
  /** `mergeKey`: los cambios seguidos con la misma clave son un solo paso del historial. */
  onChange: (filter: PhotoFilter, mergeKey?: string) => void;
  /** Restablecer: el filtro con sus ajustes de partida. */
  onReset: (filter: PhotoFilter) => void;
  /** La capa (opacidad y modo de fusión) está como empieza. */
  isLayerAtStart: boolean;
}

/** Las teclas que eligen filtro, como «1 a 9 y 0» (ver `FILTER_KEYS`). */
const FilterKeysText = () => {
  const keys = FILTER_KEYS.slice(0, PHOTO_FILTER_IDS.length);
  const lastDigit = keys.at(-1) === "0" ? keys.at(-2) : keys.at(-1);
  return (
    <>
      <Kbd>1</Kbd> a <Kbd>{lastDigit}</Kbd>
      {keys.includes("0") && (
        <>
          {" "}
          y <Kbd>0</Kbd>
        </>
      )}
    </>
  );
};

/**
 * La pestaña Filtros del panel Fondo: la rejilla de filtros, sus botones
 * (Comparar, Pausar y Restablecer), qué hace el elegido
 * (con los atajos, si hay teclado) y sus ajustes. El filtro se ve en vivo en
 * el lienzo, y al comparar, la línea va encima de la foto.
 */
const FilterEditor = ({
  filter,
  photo,
  filterOf,
  onChange,
  onReset,
  isLayerAtStart,
}: FilterEditorProps) => {
  // Crea el contexto WebGL una vez, al abrir la pestaña.
  const [canPaint] = useState(canPaintFilters);
  const aboutTitleId = useId();
  const { isComparing, isPanelAside, toggleComparing } = useComparison();
  // Los números de los atajos, solo con teclado y ratón (no en el móvil).
  const hasKeyboard = useMediaQuery(HOVER_QUERY);

  // Con un panel abierto, las animaciones se pausan. En escritorio, un
  // filtro animado no: hay que verlo moverse mientras se ajusta. En el
  // móvil, sí, aunque el botón siga en «Pausar»: moviéndose, la app iba
  // lenta con el panel abierto. Sigue en cuanto la hoja termina de cerrarse,
  // que es cuando se desmonta este componente (después de su animación de
  // salida), y desde el fotograma en que se quedó.
  const isMoving = isFilterMoving(filter);
  const isDesktop = useMediaQuery(DESKTOP_QUERY);
  useEffect(() => {
    if (!isMoving) return;
    return isDesktop ? keepAnimationsRunning() : pauseAnimations();
  }, [isMoving, isDesktop]);
  // Por eso, en el móvil, un aviso junto a Pausar lo explica. Con el panel
  // apartado (al arrastrar un ajuste o al comparar), el aviso no.
  const isAdjusting = useIsAdjusting();
  const hasMovingHint = isMoving && !isDesktop && !isAdjusting;

  // Al cambiar de filtro sigue la pausa: la del ejemplo es de todos.
  const chooseFilter = (id: PhotoFilterId) =>
    onChange({ ...filterOf(id), pausedAt: filter.pausedAt });

  // Los filtros quietos no se pausan.
  const togglePause = () => {
    if (isAnimatedFilter(filter.id)) onChange(togglePaused(filter));
  };

  useFilterShortcuts({
    isEnabled: canPaint,
    currentId: filter.id,
    chooseFilter,
    toggleComparing,
    togglePause,
  });

  if (!canPaint) return <p className={styles.hint}>{NO_WEBGL_MESSAGE}</p>;

  const { name, description } = PHOTO_FILTERS[filter.id];

  return (
    <>
      <FilterPicker
        filter={filter}
        onChange={chooseFilter}
        filterOf={filterOf}
        photo={photo}
        hasShortcutNumbers={hasKeyboard}
      />
      <FilterActions
        filter={filter}
        onReset={onReset}
        isLayerAtStart={isLayerAtStart}
        isComparing={isComparing}
        onToggleComparing={toggleComparing}
        onTogglePause={togglePause}
        isPanelAside={isPanelAside}
        hasMovingHint={hasMovingHint}
      />
      <section className={styles.about} aria-labelledby={aboutTitleId}>
        <h3 id={aboutTitleId} className={styles.title}>
          {name}
        </h3>
        <p className={styles.description}>{description}</p>
      </section>
      {hasKeyboard && (
        <p className={styles.shortcuts}>
          Atajos: <FilterKeysText /> eligen filtro, <Kbd>←</Kbd> <Kbd>→</Kbd>{" "}
          los recorren, <Kbd>C</Kbd> compara y <Kbd>P</Kbd> pausa.
        </p>
      )}
      <FilterSettings filter={filter} onChange={onChange} />
      {isComparing && <ComparisonOverlay filterName={name} />}
    </>
  );
};

export default FilterEditor;
