import { CloudSun } from "lucide-react";
import type { MenuItem } from "../../../components/ui/Menu";
import { WEATHER_SIZE } from "../../../editor/elements/weather/weatherDefaults";
import { ensureWeatherFonts } from "../../../editor/elements/weather/weatherFonts";
import { fitView } from "../../../editor/engine/viewport";
import type { TemperatureUnit } from "../../../editor/model/types";
import {
  centerInsideDocument,
  viewBesidePanel,
} from "../../../editor/stage/placeBesidePanel";
import {
  documentPointAtViewCenter,
  documentSizeInView,
  viewStore,
  type ViewState,
} from "../../../editor/stage/viewStore";
import { editorStore } from "../../../editor/store/editorStore";
import { selectWeather } from "../../../editor/store/selectors";
import { DESKTOP_QUERY } from "../../../hooks/useMediaQuery";
import { WEATHER_TEXTS } from "../constants/weatherTexts";

/** Cuánto ocupa un clima nuevo del lado más corto de lo que se ve. */
const NEW_WEATHER_SHARE = 0.4;

/**
 * Lo que mide la hoja del panel en el móvil, de la ventana: la hoja compacta
 * llega al 55 % (`55dvh` en Panel.module.css), y la del clima la llena.
 */
const SHEET_HEIGHT_SHARE = 0.55;

/** Lo que tapará el panel del clima, que aún no está abierto. */
const panelRectWhenOpen = () => {
  const { innerWidth: width, innerHeight: height } = window;
  if (window.matchMedia(DESKTOP_QUERY).matches) {
    const panelWidth = parseFloat(
      getComputedStyle(document.documentElement).getPropertyValue(
        "--panel-width"
      )
    );
    return new DOMRect(width - panelWidth, 0, panelWidth, height);
  }
  const sheetHeight = height * SHEET_HEIGHT_SHARE;
  return new DOMRect(0, height - sheetHeight, width, sheetHeight);
};

/**
 * La vista que quedará junto al panel abierto. En el móvil, con el documento
 * ajustado a la pantalla, al abrirse la hoja se ajusta encima de ella
 * (`useSheetInset`): se ve entero.
 */
const viewWithPanelOpen = (): ViewState => {
  const state = viewStore.getState();
  const view = viewBesidePanel(state, panelRectWhenOpen());
  if (!state.isFitted || window.matchMedia(DESKTOP_QUERY).matches) return view;
  return {
    ...view,
    view: fitView(
      view.stageSize,
      editorStore.getState().canvasSize,
      view.insets
    ),
  };
};

/**
 * Dónde va un clima nuevo y con qué escala: en el centro de lo que se verá
 * junto al panel, con el 40 % del lado más corto, y dentro del documento (lo
 * de fuera no se exportaría).
 */
const newWeatherPlacement = () => {
  const view = viewWithPanelOpen();
  const visible = documentSizeInView(view);
  const side = NEW_WEATHER_SHARE * Math.min(visible.width, visible.height);
  const center = centerInsideDocument(
    documentPointAtViewCenter(view),
    { width: side, height: side },
    editorStore.getState().canvasSize
  );
  return { center, scale: side / WEATHER_SIZE };
};

/** °F con el navegador en inglés de Estados Unidos; °C en los demás. */
const defaultTemperatureUnit = (): TemperatureUnit =>
  navigator.language === "en-US" ? "F" : "C";

/**
 * Pone el sticker de clima, seleccionado y en modo Texto, y abre su panel.
 * Solo hay uno: si ya está, lo selecciona y abre su panel para editarlo.
 * Antes de ponerlo carga sus fuentes: así sale entero desde el principio.
 */
const openWeather = async () => {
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

/** «Añadir clima», para el menú Insertar (también en un video). */
export const ADD_WEATHER_MENU_ITEM: MenuItem = {
  label: WEATHER_TEXTS.add,
  icon: CloudSun,
  onSelect: () => void openWeather(),
};
