import { ToggleGroup } from "radix-ui";
import { isAnimatedFilter } from "../../../../editor/engine/filters/animatedFilters";
import {
  PHOTO_FILTERS,
  PHOTO_FILTER_IDS,
} from "../../../../editor/engine/filters/definitions";
import type {
  PhotoFilter,
  PhotoFilterId,
} from "../../../../editor/model/types";
import { useThumbnailPhoto } from "../../hooks/useThumbnailPhoto";
import { FILTER_KEYS } from "../../utils/getFilterShortcut";
import FilterThumbnail from "../FilterThumbnail/FilterThumbnail";
import styles from "./FilterPicker.module.css";

interface FilterPickerProps {
  /** El filtro aplicado. */
  filter: PhotoFilter;
  onChange: (id: PhotoFilterId) => void;
  /** Cada filtro con sus últimos ajustes, para su miniatura. */
  filterOf: (id: PhotoFilterId) => PhotoFilter;
  /** La foto del documento. */
  photo: HTMLCanvasElement;
  /** Delante del nombre, la tecla que lo elige (con teclado). */
  hasShortcutNumbers: boolean;
}

/**
 * Los filtros en una rejilla de tarjetas, cada una con la foto filtrada en
 * pequeño. Es un grupo de radio: Tab entra en el elegido, las flechas pasan
 * de uno a otro y el lector anuncia «3 de 7, seleccionado».
 */
const FilterPicker = ({
  filter,
  onChange,
  filterOf,
  photo,
  hasShortcutNumbers,
}: FilterPickerProps) => {
  const thumbnailPhoto = useThumbnailPhoto(photo);

  return (
    <ToggleGroup.Root
      type="single"
      aria-label="Filtros"
      value={filter.id}
      // Volver a pulsar el elegido no lo quita (llegaría "").
      onValueChange={(next) => next && onChange(next as PhotoFilterId)}
      className={styles.grid}
    >
      {PHOTO_FILTER_IDS.map((id, index) => {
        const { name } = PHOTO_FILTERS[id];
        const isAnimated = isAnimatedFilter(id);
        return (
          <ToggleGroup.Item
            key={id}
            value={id}
            className={styles.card}
            // Sin él, el lector juntaría el nombre y la etiqueta («Teleanimado»).
            aria-label={isAnimated ? `${name}, animado` : name}
          >
            <FilterThumbnail
              // El aplicado, tal como está (también al deshacer).
              filter={id === filter.id ? filter : filterOf(id)}
              photo={thumbnailPhoto}
              className={styles.thumbnail}
            />
            <span>
              {/* Del 11.º en adelante ya no hay tecla. */}
              {hasShortcutNumbers && index < FILTER_KEYS.length && (
                <span className={styles.shortcut}>{FILTER_KEYS[index]} </span>
              )}
              {name}
            </span>
            {isAnimated && <span className={styles.animated}>animado</span>}
          </ToggleGroup.Item>
        );
      })}
    </ToggleGroup.Root>
  );
};

export default FilterPicker;
