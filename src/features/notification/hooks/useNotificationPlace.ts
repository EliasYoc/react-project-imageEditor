import { useEditorStore } from "../../../editor/store/editorStore";
import { selectVideo } from "../../../editor/store/selectors";
import type { NotificationPlace } from "../constants/notificationOptions";

/** Dónde van las notificaciones: en un video, en el audio o en el lienzo. */
export const useNotificationPlace = (): NotificationPlace =>
  useEditorStore((state) =>
    selectVideo(state) ? "video" : state.audio ? "audio" : "canvas"
  );
