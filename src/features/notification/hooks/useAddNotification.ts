import { useEditorStore } from "../../../editor/store/editorStore";
import { selectCanAddNotification } from "../../../editor/store/selectors";
import { addNotificationAfterLast } from "../utils/addNotificationAfterLast";

/**
 * «Notificación», para el menú Insertar: la pone detrás de la última y abre
 * su panel. No se puede si ya hay 10 o no cabe en el video o el audio.
 */
export const useAddNotification = () => ({
  canAddNotification: useEditorStore(selectCanAddNotification),
  addNotification: () => void addNotificationAfterLast(),
});
