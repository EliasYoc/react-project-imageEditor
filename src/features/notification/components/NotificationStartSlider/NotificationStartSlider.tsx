import { Slider } from "../../../../components/ui/Slider";
import {
  MAX_WAIT_SECONDS,
  notificationSlot,
} from "../../../../editor/elements/notification/notificationSequence";
import {
  editorStore,
  useEditorStore,
} from "../../../../editor/store/editorStore";
import {
  selectNotificationTimeLimit,
  selectNotifications,
} from "../../../../editor/store/selectors";
import { startRange } from "../../../../lib/canvasToast/toastSequence";
import { MERGE_KEYS } from "../../constants/notificationOptions";
import { formatClock } from "../../utils/formatNotificationTime";

interface NotificationStartSliderProps {
  index: number;
}

/**
 * «Aparece en»: en qué segundo empieza la que se edita, sin cruzarse con las
 * demás. Va bajo la barra de las notificaciones, donde se ve moverse su
 * bloque. Si no tiene hueco para moverse, no sale.
 */
const NotificationStartSlider = ({ index }: NotificationStartSliderProps) => {
  const notifications = useEditorStore(selectNotifications);
  const limit = useEditorStore(selectNotificationTimeLimit);
  const { id, startSeconds } = notifications[index];
  const start = startRange(
    notifications.map(notificationSlot),
    index,
    limit,
    MAX_WAIT_SECONDS
  );
  if (start.max <= start.min) return null;

  return (
    <Slider
      label="Aparece en"
      value={startSeconds}
      min={start.min}
      max={start.max}
      step={0.1}
      valueText={formatClock(startSeconds)}
      onChange={(seconds) =>
        editorStore
          .getState()
          .editNotification(
            id,
            { startSeconds: seconds },
            MERGE_KEYS.startSeconds
          )
      }
    />
  );
};

export default NotificationStartSlider;
