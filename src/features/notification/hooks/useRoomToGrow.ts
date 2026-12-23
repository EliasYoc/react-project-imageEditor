import { notificationSlot } from "../../../editor/elements/notification/notificationSequence";
import { useEditorStore } from "../../../editor/store/editorStore";
import {
  selectNotificationTimeLimit,
  selectNotifications,
} from "../../../editor/store/selectors";
import { roomToGrow } from "../../../lib/canvasToast/toastSequence";

/**
 * Cuántos segundos más puede durar la notificación `index` sin que ella o
 * las de después se salgan del audio o del video (Infinity en un lienzo).
 */
export const useRoomToGrow = (index: number) => {
  const notifications = useEditorStore(selectNotifications);
  const limit = useEditorStore(selectNotificationTimeLimit);
  return roomToGrow(notifications.map(notificationSlot), index, limit);
};
