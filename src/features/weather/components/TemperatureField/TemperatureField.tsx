import { useId, useState } from "react";
import { Segmented } from "../../../../components/ui/Segmented";
import {
  formatTemperature,
  isAllowedTemperatureText,
  parseTemperature,
  passedDesignLimit,
  shownTemperature,
  toggleTemperatureSign,
} from "../../../../editor/elements/weather/weatherTemperature";
import type { WeatherElement } from "../../../../editor/model/types";
import { editorStore } from "../../../../editor/store/editorStore";
import {
  designLimitHint,
  TEMPERATURE_MERGE_KEY,
  TEMPERATURE_UNIT_ITEMS,
  WEATHER_DESIGN_LABELS,
  WEATHER_TEXTS,
} from "../../constants/weatherTexts";
import styles from "./TemperatureField.module.css";

/**
 * «Temperatura»: el número, el «±» (el teclado numérico del iPhone no tiene
 * signo menos) y «°C | °F». El campo solo deja escribir un entero dentro del
 * rango, y el sticker lo muestra mientras se escribe. Vacío, o con solo el
 * signo, el sticker sale sin temperatura; también si no tiene sentido con su
 * diseño, y una nota debajo dice por qué. Cambiar de unidad convierte el
 * número desde lo que se escribió: ir y volver no lo cambia.
 */
const TemperatureField = ({ weather }: { weather: WeatherElement }) => {
  const inputId = useId();
  const hintId = useId();
  const limit = passedDesignLimit(weather);
  const shown = formatTemperature(shownTemperature(weather));
  const [text, setText] = useState(shown);
  // Si cambia desde fuera (la unidad, deshacer), el campo lo muestra.
  const [lastShown, setLastShown] = useState(shown);
  if (shown !== lastShown) {
    setLastShown(shown);
    setText(shown);
  }
  const textWithOtherSign = toggleTemperatureSign(text);
  // Con −80 °C, el «±» no hace nada: 80 °C se sale del rango.
  const canToggleSign = isAllowedTemperatureText(
    textWithOtherSign,
    weather.unit
  );

  const changeText = (next: string) => {
    // Lo que no se permite no llega a escribirse: el campo se queda igual.
    if (!isAllowedTemperatureText(next, weather.unit)) return;
    setText(next);
    // Vacío o solo el signo: null, el sticker sin temperatura.
    const typed = parseTemperature(next, weather.unit);
    // Lo escrito se queda como está mientras se escribe: sin esto, «-0» (el
    // principio de «-05») se cambiaría por «0», que es lo que se muestra, y
    // el signo solo («−», el principio de «−5») se borraría.
    setLastShown(formatTemperature(typed && typed.value));
    editorStore
      .getState()
      .editElement(weather.id, { typed }, TEMPERATURE_MERGE_KEY);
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
          disabled={!canToggleSign}
          onClick={() => changeText(textWithOtherSign)}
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
          aria-describedby={limit ? hintId : undefined}
          onChange={(event) => changeText(event.target.value)}
          // Con solo el signo, el campo se queda vacío, como el sticker.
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
      {limit && (
        <p id={hintId} className={styles.hint} role="status">
          {designLimitHint(
            WEATHER_DESIGN_LABELS[weather.design],
            limit.isMinimum,
            `${formatTemperature(limit.value)} °${weather.unit}`
          )}
        </p>
      )}
    </div>
  );
};

export default TemperatureField;
