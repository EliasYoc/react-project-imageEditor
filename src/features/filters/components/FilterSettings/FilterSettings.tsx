import { Checkbox } from "../../../../components/ui/Checkbox";
import { Slider } from "../../../../components/ui/Slider";
import { setAdjusting } from "../../../../components/ui/adjusting";
import {
  controlsOf,
  createPhotoFilter,
  readSetting,
  withSetting,
  type FilterControl,
  type SettingValue,
} from "../../../../editor/engine/filters/definitions";
import type { PhotoFilter, Rgba } from "../../../../editor/model/types";
import FilterChoice from "../FilterChoice/FilterChoice";
import FilterColors from "../FilterColors/FilterColors";
import styles from "./FilterSettings.module.css";

interface FilterSettingsProps {
  filter: PhotoFilter;
  /** `mergeKey`: los cambios seguidos con la misma clave son un solo paso del historial. */
  onChange: (filter: PhotoFilter, mergeKey?: string) => void;
}

type SliderControl = Extract<FilterControl, { kind: "slider" }>;

const isColorList = (value: SettingValue): value is readonly Rgba[] =>
  typeof value === "object";

/** Un % hacia un lado, como «30 % a la izquierda» (0 % es recto). */
const directionText = (shown: number) => {
  if (shown === 0) return "0 %";
  const side = shown < 0 ? "izquierda" : "derecha";
  return `${Math.abs(shown)} % a la ${side}`;
};

/**
 * Lo que muestra un slider: el valor en % (hacia un lado, en `direction`),
 * tal cual o, en un multiplicador, la posición de su paso (la barra avanza
 * lo mismo entre dos pasos cualesquiera, aunque no estén a la misma
 * distancia).
 */
const sliderProps = ({ range }: SliderControl, value: number) => {
  switch (range.unit) {
    case "percent":
      return {
        min: Math.round(range.min * 100),
        max: Math.round(range.max * 100),
        value: Math.round(value * 100),
        valueText: `${Math.round(value * 100)} %`,
        toValue: (shown: number) => shown / 100,
      };
    case "count":
      return {
        min: range.min,
        max: range.max,
        value,
        valueText: String(value),
        toValue: (shown: number) => shown,
      };
    case "direction":
      return {
        min: Math.round(range.min * 100),
        max: Math.round(range.max * 100),
        value: Math.round(value * 100),
        valueText: directionText(Math.round(value * 100)),
        toValue: (shown: number) => shown / 100,
      };
    case "multiplier":
      return {
        min: 0,
        max: range.steps.length - 1,
        value: range.steps.indexOf(value),
        valueText: `×${value}`,
        toValue: (shown: number) => range.steps[shown],
      };
  }
};

/**
 * Los ajustes del filtro, en el orden de su tabla (`PHOTO_FILTERS`): un
 * slider para cada número, una casilla para cada sí/no, unas opciones para
 * cada elección y una fila de muestras para cada lista de colores. El
 * primero es el principal. Al
 * arrastrar un slider el panel se aparta y se ve la foto entera, como con la
 * opacidad.
 */
const FilterSettings = ({ filter, onChange }: FilterSettingsProps) => (
  <div className={styles.settings}>
    {controlsOf(filter).map((control) => {
      const value = readSetting(filter, control.key);
      if (control.kind === "checkbox") {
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
      }
      if (control.kind === "choice") {
        return (
          <FilterChoice
            key={control.key}
            label={control.label}
            value={String(value)}
            options={control.options}
            onChange={(choice) =>
              onChange(withSetting(filter, control.key, choice))
            }
          />
        );
      }
      if (control.kind === "colors") {
        const defaults = readSetting(createPhotoFilter(filter.id), control.key);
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
      const { toValue, ...slider } = sliderProps(control, Number(value));
      return (
        <Slider
          key={control.key}
          label={control.label}
          {...slider}
          onChange={(shown) =>
            onChange(
              withSetting(filter, control.key, toValue(shown)),
              `filter:${filter.id}:${control.key}`
            )
          }
          onDraggingChange={setAdjusting}
        />
      );
    })}
  </div>
);

export default FilterSettings;
