import { BellPlus } from "lucide-react";
import type { MenuItem } from "../../../components/ui/Menu";
import { useEditorStore } from "../../../editor/store/editorStore";
import { selectCanAddNotification } from "../../../editor/store/selectors";
import { addNotificationAfterLast } from "../utils/addNotificationAfterLast";

/**
 * «Añadir notificación», para el menú Insertar: la pone detrás de la última
 * y abre su panel. Desactivada si ya hay 10 o no cabe en el video o el audio.
 */
export const useAddNotification = (): MenuItem => {
  const canAdd = useEditorStore(selectCanAddNotification);
  return {
    label: "Añadir notificación",
    icon: BellPlus,
    onSelect: () => void addNotificationAfterLast(),
    disabled: !canAdd,
  };
};
