import { Checkbox } from "../../../../components/ui/Checkbox";
import { Slider } from "../../../../components/ui/Slider";
import { setAdjusting } from "../../../../components/ui/adjusting";
import {
  controlsOf,
  readSetting,
  withSetting,
  type FilterControl,
} from "../../../../editor/engine/filters/definitions";
import type { PhotoFilter } from "../../../../editor/model/types";
import styles from "./FilterSettings.module.css";

interface FilterSettingsProps {
  filter: PhotoFilter;
  /** `mergeKey`: los cambios seguidos con la misma clave son un solo paso del historial. */
  onChange: (filter: PhotoFilter, mergeKey?: string) => void;
}

type SliderControl = Extract<FilterControl, { kind: "slider" }>;

/** Lo que muestra un slider: el valor en % (de 0 a 1) o tal cual. */
const sliderProps = ({ range }: SliderControl, value: number) =>
  range.unit === "percent"
    ? {
        min: 0,
        max: 100,
        value: Math.round(value * 100),
        valueText: `${Math.round(value * 100)} %`,
        toValue: (shown: number) => shown / 100,
      }
    : {
        min: range.min,
        max: range.max,
        value,
        valueText: String(value),
        toValue: (shown: number) => shown,
      };

/**
 * Los ajustes del filtro, en el orden de su tabla (`PHOTO_FILTERS`): un
 * slider para cada número y una casilla para cada sí/no. El primero es el
 * principal. Al arrastrar un slider el panel se aparta y se ve la foto
 * entera, como con la opacidad.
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
