import { Pencil } from "lucide-react";
import { IconButton } from "../../../../components/ui/Button";
import { ToolbarButton } from "../../../../components/ui/Toolbar";
import { isTimeDateElement } from "../../../../editor/model/types";
import {
  editorStore,
  useEditorStore,
} from "../../../../editor/store/editorStore";
import { selectSelectedElement } from "../../../../editor/store/selectors";
import { TIME_DATE_TEXTS } from "../../constants/timeDateTexts";

/** Abre el panel del sticker seleccionado. */
const startEditingSelected = () => {
  const { selectedElementId, startTimeDateEditing } = editorStore.getState();
  if (selectedElementId) startTimeDateEditing(selectedElementId);
};

/**
 * «Editar la hora» o «Editar la fecha», en la barra del sticker
 * seleccionado: abre su panel. Con otro elemento seleccionado no sale.
 */
const TimeDateEditButton = () => {
  const task = useEditorStore((state) => {
    const selected = selectSelectedElement(state);
    return isTimeDateElement(selected) ? selected.whatTask : null;
  });
  if (!task) return null;
  return (
    <ToolbarButton>
      <IconButton
        size="sm"
        icon={Pencil}
        aria-label={
          task === "time" ? TIME_DATE_TEXTS.editTime : TIME_DATE_TEXTS.editDate
        }
        onClick={startEditingSelected}
      />
    </ToolbarButton>
  );
};

export default TimeDateEditButton;
