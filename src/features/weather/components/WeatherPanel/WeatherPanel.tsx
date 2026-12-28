import { CloudSun } from "lucide-react";
import { useState } from "react";
import { Panel } from "../../../../components/ui/Panel";
import { Segmented } from "../../../../components/ui/Segmented";
import { useSheetInset } from "../../../../editor/stage/useSheetInset";
import {
  editorStore,
  useEditorStore,
} from "../../../../editor/store/editorStore";
import { selectWeather } from "../../../../editor/store/selectors";
import { DESKTOP_QUERY, useMediaQuery } from "../../../../hooks/useMediaQuery";
import {
  WEATHER_MOVEMENT_ITEMS,
  WEATHER_TEXTS,
} from "../../constants/weatherTexts";
import TemperatureField from "../TemperatureField/TemperatureField";
import WeatherDesignPicker from "../WeatherDesignPicker/WeatherDesignPicker";
import WeatherPreview from "../WeatherPreview/WeatherPreview";
import styles from "./WeatherPanel.module.css";

/**
 * El panel del clima: la vista previa, la temperatura, el movimiento y el
 * diseño. Mientras está abierto, el sticker del lienzo se queda quieto (como
 * todo con un panel abierto) y se mueve la vista previa. En el móvil, el
 * documento se achica encima de la hoja para que se vea el sticker.
 */
const WeatherPanel = () => {
  const weather = useEditorStore(selectWeather);
  const isEditing = useEditorStore((state) => state.isEditingWeather);
  const isDesktop = useMediaQuery(DESKTOP_QUERY);
  const [body, setBody] = useState<HTMLDivElement | null>(null);
  useSheetInset(isDesktop ? null : body);

  return (
    <Panel
      open={isEditing && weather !== null}
      onOpenChange={(open) =>
        !open && editorStore.getState().stopWeatherEditing()
      }
      title={WEATHER_TEXTS.title}
      icon={CloudSun}
      description={WEATHER_TEXTS.description}
      isCompactSheet
    >
      {weather && (
        <div ref={setBody} className={styles.body}>
          <div className={styles.top}>
            <WeatherPreview weather={weather} />
            <div className={styles.settings}>
              <TemperatureField weather={weather} />
              <span className={styles.label} aria-hidden="true">
                {WEATHER_TEXTS.movement}
              </span>
              <Segmented
                label={WEATHER_TEXTS.movement}
                size="sm"
                value={weather.isAnimated ? "animated" : "still"}
                onChange={(movement) =>
                  editorStore.getState().editElement(weather.id, {
                    isAnimated: movement === "animated",
                  })
                }
                items={WEATHER_MOVEMENT_ITEMS}
                className={styles.movement}
              />
            </div>
          </div>
          <WeatherDesignPicker weather={weather} />
        </div>
      )}
    </Panel>
  );
};

export default WeatherPanel;
