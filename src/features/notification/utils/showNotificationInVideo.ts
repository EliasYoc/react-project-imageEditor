import type { NotificationElement } from "../../../editor/model/types";
import { editorStore } from "../../../editor/store/editorStore";
import { videoClipEnd } from "../../../editor/model/videoClip";
import { selectVideo, selectVideoClip } from "../../../editor/store/selectors";
import { toastTiming } from "../../../lib/canvasToast/toastTiming";

/**
 * En un video, lo lleva al momento en que `notification` ya está abierta:
 * allí se ve la de cada segundo, y así se ve quieta donde va. Si su momento
 * quedó fuera del trozo, se queda en el final. Sin video no hace nada (se ve la
 * elegida).
 */
export const showNotificationInVideo = (notification: NotificationElement) => {
  const state = editorStore.getState();
  const video = selectVideo(state);
  const clip = selectVideoClip(state);
  if (!video || !clip) return;
  const openedAt = notification.startSeconds + toastTiming(notification).restAt;
  video.element.currentTime = Math.min(
    clip.start + openedAt,
    videoClipEnd(clip)
  );
};
