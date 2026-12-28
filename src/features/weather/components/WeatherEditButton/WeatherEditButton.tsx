import { Pencil } from "lucide-react";
import { IconButton } from "../../../../components/ui/Button";
import { ToolbarButton } from "../../../../components/ui/Toolbar";
import { isWeatherElement } from "../../../../editor/model/types";
import {
  editorStore,
  useEditorStore,
} from "../../../../editor/store/editorStore";
import { selectSelectedElement } from "../../../../editor/store/selectors";
import { WEATHER_TEXTS } from "../../constants/weatherTexts";

/**
 * «Editar el clima», en la barra del clima seleccionado: abre su panel. Con
 * otro elemento seleccionado no sale.
 */
const WeatherEditButton = () => {
  const isWeatherSelected = useEditorStore((state) =>
    isWeatherElement(selectSelectedElement(state))
  );
  if (!isWeatherSelected) return null;
  return (
    <ToolbarButton>
      <IconButton
        size="sm"
        icon={Pencil}
        aria-label={WEATHER_TEXTS.edit}
        onClick={() => editorStore.getState().startWeatherEditing()}
      />
    </ToolbarButton>
  );
};

export default WeatherEditButton;
