import { ArrowLeft, ArrowRight } from "lucide-react";
import { Checkbox } from "../../../../components/ui/Checkbox";
import { ChoiceField } from "../../../../components/ui/ChoiceField";
import type { SegmentedItem } from "../../../../components/ui/Segmented";
import {
  controlsOf,
  createPhotoFilter,
  readSetting,
  withSetting,
  type LevelUnit,
  type SettingValue,
} from "../../../../editor/engine/filters/definitions";
import type { PhotoFilter, Rgba } from "../../../../editor/model/types";
import FilterColors from "../FilterColors/FilterColors";
import styles from "./FilterSettings.module.css";

interface FilterSettingsProps {
  filter: PhotoFilter;
  /** `mergeKey`: los cambios seguidos con la misma clave son un solo paso del historial. */
  onChange: (filter: PhotoFilter, mergeKey?: string) => void;
}

const isColorList = (value: SettingValue): value is readonly Rgba[] =>
  typeof value === "object";

/** Una proporción en %, como «50 %». */
const percentText = (value: number) => `${Math.round(value * 100)} %`;

/** Un % hacia un lado, como «30 % a la izquierda» (0 % es recto). */
const directionText = (shown: number) => {
  if (shown === 0) return "0 %";
  const side = shown < 0 ? "izquierda" : "derecha";
  return `${Math.abs(shown)} % a la ${side}`;
};

/** Las opciones de una elección: su valor y su texto, en el orden del panel. */
const choiceItems = (
  options: Readonly<Record<string, string>>
): SegmentedItem<string>[] =>
  Object.entries(options).map(([value, label]) => ({ value, label }));

/**
 * Una opción hacia un lado: el % con una flecha delante, y el lector de
 * pantalla oye «50 % a la izquierda».
 */
const directionItem = (level: number): SegmentedItem<string> => {
  const shown = Math.round(level * 100);
  const item = {
    value: String(level),
    label: percentText(Math.abs(level)),
    accessibleLabel: directionText(shown),
  };
  if (shown < 0) return { ...item, icon: ArrowLeft };
  if (shown > 0) return { ...item, icon: ArrowRight };
  return item;
};

/** Una opción de unos niveles, con su valor en su unidad: «50 %», «7» o «×1.5». */
const levelItem = (unit: LevelUnit, level: number): SegmentedItem<string> => {
  const value = String(level);
  switch (unit) {
    case "percent":
      return { value, label: percentText(level) };
    case "count":
      return { value, label: value };
    case "multiplier":
      return { value, label: `×${level}` };
    case "direction":
      return directionItem(level);
  }
};

/**
 * Los ajustes del filtro, en el orden de su tabla (`PHOTO_FILTERS`): unos
 * niveles para cada número, una casilla para cada sí/no, unas opciones para
 * cada elección y una fila de muestras para cada lista de colores. El
 * primero es el principal. Cada toque en unos niveles o en una elección es
 * un paso del historial.
 */
const FilterSettings = ({ filter, onChange }: FilterSettingsProps) => (
  <div className={styles.settings}>
    {controlsOf(filter).map((control) => {
      const value = readSetting(filter, control.key);
      switch (control.kind) {
        case "checkbox":
          return (
            <Checkbox
              key={control.key}
              label={control.label}
              isChecked={value === true}
              onChange={(isChecked) =>
                onChange(withSetting(filter, control.key, isChecked))
              }
            />
          );
        case "choice":
          return (
            <ChoiceField
              key={control.key}
              label={control.label}
              value={String(value)}
              items={choiceItems(control.options)}
              onChange={(choice) =>
                onChange(withSetting(filter, control.key, choice))
              }
            />
          );
        case "levels":
          return (
            <ChoiceField
              key={control.key}
              label={control.label}
              value={String(value)}
              items={control.values.map((level) =>
                levelItem(control.unit, level)
              )}
              // Con flecha no caben cinco en un móvil si no van apretadas.
              isCompact={control.unit === "direction"}
              onChange={(level) =>
                onChange(withSetting(filter, control.key, Number(level)))
              }
            />
          );
        case "colors": {
          const defaults = readSetting(
            createPhotoFilter(filter.id),
            control.key
          );
          return (
            <FilterColors
              key={control.key}
              label={control.label}
              colors={isColorList(value) ? value : []}
              defaultColors={isColorList(defaults) ? defaults : []}
              // Los cambios seguidos de un mismo color son un solo paso.
              onChange={(colors, index) =>
                onChange(
                  withSetting(filter, control.key, colors),
                  `filter:${filter.id}:${control.key}:${index}`
                )
              }
            />
          );
        }
      }
    })}
  </div>
);

export default FilterSettings;
