import { Slider } from "../../../../components/ui/Slider";
import {
  editorStore,
  useEditorStore,
} from "../../../../editor/store/editorStore";
import { selectNotifications } from "../../../../editor/store/selectors";
import { STAY_SECONDS } from "../../../../lib/canvasToast/toastTiming";
import {
  MERGE_KEYS,
  NOTIFICATION_PLACES,
} from "../../constants/notificationOptions";
import { useNotificationPlace } from "../../hooks/useNotificationPlace";
import { useRoomToGrow } from "../../hooks/useRoomToGrow";
import { formatSeconds } from "../../utils/formatNotificationTime";
import styles from "./NotificationStaySlider.module.css";

interface NotificationStaySliderProps {
  index: number;
}

/**
 * «Tiempo que se queda» de la que se edita, bajo «Aparece en». Si no cabe
 * más en el audio o el video, el máximo baja y lo dice.
 */
const NotificationStaySlider = ({ index }: NotificationStaySliderProps) => {
  const { id, staySeconds } = useEditorStore(selectNotifications)[index];
  const room = useRoomToGrow(index);
  const where = NOTIFICATION_PLACES[useNotificationPlace()].where;
  const stayMax = Math.max(
    STAY_SECONDS.min,
    Math.min(STAY_SECONDS.max, Math.floor(staySeconds + room))
  );

  return (
    <>
      <Slider
        label="Tiempo que se queda"
        value={staySeconds}
        min={STAY_SECONDS.min}
        max={stayMax}
        step={1}
        valueText={formatSeconds(staySeconds)}
        onChange={(seconds) =>
          editorStore
            .getState()
            .editNotification(
              id,
              { staySeconds: seconds },
              MERGE_KEYS.staySeconds
            )
        }
      />
      {stayMax < STAY_SECONDS.max && (
        <p className={styles.hint}>
          Puede quedarse hasta {formatSeconds(stayMax)}: si no, no cabe en el{" "}
          {where}.
        </p>
      )}
    </>
  );
};

export default NotificationStaySlider;
