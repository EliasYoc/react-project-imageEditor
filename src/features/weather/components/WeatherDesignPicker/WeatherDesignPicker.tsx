import { ToggleGroup } from "radix-ui";
import { useId } from "react";
import { WEATHER_DESIGNS } from "../../../../editor/elements/weather/weatherDesigns";
import type {
  WeatherDesign,
  WeatherElement,
} from "../../../../editor/model/types";
import { editorStore } from "../../../../editor/store/editorStore";
import {
  WEATHER_DESIGN_LABELS,
  WEATHER_TEXTS,
} from "../../constants/weatherTexts";
import WeatherThumbnail from "../WeatherThumbnail/WeatherThumbnail";
import styles from "./WeatherDesignPicker.module.css";

/** «Diseño»: los 8 diseños en una rejilla de 4 × 2, cada uno con su card. */
const WeatherDesignPicker = ({ weather }: { weather: WeatherElement }) => {
  const headingId = useId();
  return (
    <section className={styles.picker} aria-labelledby={headingId}>
      <h3 id={headingId} className={styles.heading}>
        {WEATHER_TEXTS.design}
      </h3>
      <ToggleGroup.Root
        type="single"
        aria-labelledby={headingId}
        className={styles.designs}
        value={weather.design}
        // Volver a pulsar el elegido no lo deselecciona (llegaría "").
        onValueChange={(design) =>
          design &&
          editorStore
            .getState()
            .editElement(weather.id, { design: design as WeatherDesign })
        }
      >
        {WEATHER_DESIGNS.map((design) => (
          <ToggleGroup.Item
            key={design}
            value={design}
            className={styles.design}
          >
            <span className={styles.card}>
              <WeatherThumbnail weather={weather} design={design} />
            </span>
            <span className={styles.label}>
              {WEATHER_DESIGN_LABELS[design]}
            </span>
          </ToggleGroup.Item>
        ))}
      </ToggleGroup.Root>
    </section>
  );
};

export default WeatherDesignPicker;
