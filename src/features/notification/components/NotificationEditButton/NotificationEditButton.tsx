import { Pencil } from "lucide-react";
import { IconButton } from "../../../../components/ui/Button";
import { ToolbarButton } from "../../../../components/ui/Toolbar";
import { isNotificationElement } from "../../../../editor/model/types";
import {
  editorStore,
  useEditorStore,
} from "../../../../editor/store/editorStore";
import { selectSelectedElement } from "../../../../editor/store/selectors";

/**
 * «Editar la notificación», en la barra de la notificación seleccionada:
 * abre su panel. Con otro elemento seleccionado no sale.
 */
const NotificationEditButton = () => {
  const selectedId = useEditorStore((state) => {
    const selected = selectSelectedElement(state);
    return isNotificationElement(selected) ? selected.id : null;
  });
  if (!selectedId) return null;
  return (
    <ToolbarButton>
      <IconButton
        size="sm"
        icon={Pencil}
        aria-label="Editar la notificación"
        onClick={() =>
          editorStore.getState().startNotificationEditing(selectedId)
        }
      />
    </ToolbarButton>
  );
};

export default NotificationEditButton;
