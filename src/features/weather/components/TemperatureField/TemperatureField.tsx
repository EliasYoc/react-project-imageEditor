import { useId, useState } from "react";
import { Segmented } from "../../../../components/ui/Segmented";
import {
  formatTemperature,
  parseTemperature,
  shownTemperature,
  toggleTemperatureSign,
} from "../../../../editor/elements/weather/weatherTemperature";
import type { WeatherElement } from "../../../../editor/model/types";
import { editorStore } from "../../../../editor/store/editorStore";
import {
  TEMPERATURE_MERGE_KEY,
  TEMPERATURE_UNIT_ITEMS,
  WEATHER_TEXTS,
} from "../../constants/weatherTexts";
import styles from "./TemperatureField.module.css";

/**
 * «Temperatura»: el número, el «±» (el teclado numérico del iPhone no tiene
 * signo menos) y «°C | °F». Lo escrito se aplica en cuanto es válido (un
 * entero dentro del rango); si no lo es, al salir del campo vuelve al último
 * válido. Cambiar de unidad convierte el número desde lo que se escribió:
 * ir y volver no lo cambia.
 */
const TemperatureField = ({ weather }: { weather: WeatherElement }) => {
  const inputId = useId();
  const shown = formatTemperature(shownTemperature(weather));
  const [text, setText] = useState(shown);
  // Si cambia desde fuera (la unidad, deshacer), el campo lo muestra.
  const [lastShown, setLastShown] = useState(shown);
  if (shown !== lastShown) {
    setLastShown(shown);
    setText(shown);
  }
  const isValid = parseTemperature(text, weather.unit) !== null;

  const changeText = (next: string) => {
    setText(next);
    const typed = parseTemperature(next, weather.unit);
    if (typed) {
      editorStore
        .getState()
        .editElement(weather.id, { typed }, TEMPERATURE_MERGE_KEY);
    }
  };

  return (
    <div className={styles.field}>
      <label htmlFor={inputId} className={styles.label}>
        {WEATHER_TEXTS.temperature}
      </label>
      <div className={styles.row}>
        <button
          type="button"
          className={styles.sign}
          aria-label={WEATHER_TEXTS.toggleSign}
          // Sin quitarle el foco al campo: el teclado del móvil no se cierra.
          onPointerDown={(event) => event.preventDefault()}
          onClick={() => changeText(toggleTemperatureSign(text))}
        >
          ±
        </button>
        <input
          id={inputId}
          className={styles.input}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          enterKeyHint="done"
          value={text}
          aria-invalid={!isValid}
          onChange={(event) => changeText(event.target.value)}
          onBlur={() => setText(shown)}
          onKeyDown={(event) => {
            if (event.key === "Enter") event.currentTarget.blur();
          }}
        />
        <Segmented
          label={WEATHER_TEXTS.unit}
          size="sm"
          value={weather.unit}
          onChange={(unit) =>
            editorStore.getState().editElement(weather.id, { unit })
          }
          items={TEMPERATURE_UNIT_ITEMS}
          className={styles.units}
        />
      </div>
    </div>
  );
};

export default TemperatureField;
