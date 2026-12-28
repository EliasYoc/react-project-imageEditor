import { WEATHER_SIZE } from "../../../editor/elements/weather/weatherDefaults";
import { ensureWeatherFonts } from "../../../editor/elements/weather/weatherFonts";
import type { TemperatureUnit } from "../../../editor/model/types";
import {
  centerInsideDocument,
  newStickerSpot,
} from "../../../editor/stage/placeBesidePanel";
import { editorStore } from "../../../editor/store/editorStore";
import { selectWeather } from "../../../editor/store/selectors";

/**
 * Dónde va un clima nuevo y con qué escala: en el centro de lo que se verá
 * junto al panel, con el 40 % del lado más corto, y dentro del documento (lo
 * de fuera no se exportaría).
 */
const newWeatherPlacement = () => {
  const { center, side } = newStickerSpot();
  return {
    center: centerInsideDocument(
      center,
      { width: side, height: side },
      editorStore.getState().canvasSize
    ),
    scale: side / WEATHER_SIZE,
  };
};

/** °F con el navegador en inglés de Estados Unidos; °C en los demás. */
const defaultTemperatureUnit = (): TemperatureUnit =>
  navigator.language === "en-US" ? "F" : "C";

/**
 * «Clima», para el menú Insertar (también en un video). Pone el sticker, seleccionado y en modo Texto, y abre su panel.
 * Solo hay uno: si ya está, lo selecciona y abre su panel para editarlo.
 * Antes de ponerlo carga sus fuentes: así sale entero desde el principio.
 */
export const openWeather = async () => {
  const existing = selectWeather(editorStore.getState());
  if (existing) {
    editorStore.getState().selectElement(existing.id);
  } else {
    await ensureWeatherFonts();
    editorStore.getState().addWeather({
      ...newWeatherPlacement(),
      unit: defaultTemperatureUnit(),
    });
  }
  const { setMode, startWeatherEditing } = editorStore.getState();
  setMode("text");
  startWeatherEditing();
};
