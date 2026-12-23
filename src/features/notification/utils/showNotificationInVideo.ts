import type { NotificationElement } from "../../../editor/model/types";
import { editorStore } from "../../../editor/store/editorStore";
import { selectVideo } from "../../../editor/store/selectors";
import { toastTiming } from "../../../lib/canvasToast/toastTiming";

/**
 * En un video, lo lleva al momento en que `notification` ya está abierta:
 * allí se ve la de cada segundo, y así se ve quieta donde va. Sin video no
 * hace nada (se ve la elegida).
 */
export const showNotificationInVideo = (notification: NotificationElement) => {
  const video = selectVideo(editorStore.getState());
  if (!video) return;
  video.element.currentTime =
    notification.startSeconds + toastTiming(notification).restAt;
};
