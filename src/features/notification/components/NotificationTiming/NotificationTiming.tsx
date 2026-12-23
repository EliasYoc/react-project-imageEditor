import { RotateCcw } from "lucide-react";
import { useId, useRef } from "react";
import { Button } from "../../../../components/ui/Button";
import { Slider } from "../../../../components/ui/Slider";
import { notificationColors } from "../../../../editor/elements/notification/notificationPaint";
import type { NotificationElement } from "../../../../editor/model/types";
import { restartNotificationLoop } from "../../../../editor/stage/notificationClock";
import { editorStore } from "../../../../editor/store/editorStore";
import { rgbToCss } from "../../../../lib/canvasToast/toastColors";
import {
  STAY_SECONDS,
  toastTiming,
} from "../../../../lib/canvasToast/toastTiming";
import {
  MERGE_KEYS,
  NOTIFICATION_PLACES,
} from "../../constants/notificationOptions";
import { useLoopPlayhead } from "../../hooks/useLoopPlayhead";
import { useNotificationPlace } from "../../hooks/useNotificationPlace";
import { useRoomToGrow } from "../../hooks/useRoomToGrow";
import { formatSeconds } from "../../utils/formatNotificationTime";
import { timingBarPercent, timingBarWidths } from "../../utils/timingBar";
import styles from "./NotificationTiming.module.css";

interface NotificationTimingProps {
  notification: NotificationElement;
  index: number;
}

/**
 * «Tiempo»: una barra con la entrada, la carga, lo que se
 * queda y la salida (y una raya por donde va en el lienzo), sus segundos y
 * el total, y cuánto se queda.
 */
const NotificationTiming = ({
  notification,
  index,
}: NotificationTimingProps) => {
  const room = useRoomToGrow(index);
  const where = NOTIFICATION_PLACES[useNotificationPlace()].where;
  const headRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const timing = toastTiming(notification);
  const widths = timingBarWidths(timing);
  useLoopPlayhead(headRef, notification.id, (seconds) =>
    timingBarPercent(timing, widths, seconds)
  );

  const { id, staySeconds } = notification;
  const edit = (patch: Partial<NotificationElement>, mergeKey: string) =>
    editorStore.getState().editNotification(id, patch, mergeKey);
  const stayMax = Math.max(
    STAY_SECONDS.min,
    Math.min(STAY_SECONDS.max, Math.floor(staySeconds + room))
  );
  const accent = rgbToCss(notificationColors(notification).accent);
  const phases = [
    { label: "Entrada", seconds: timing.entry },
    ...(notification.isLoading
      ? [{ label: "Cargando", seconds: timing.loading }]
      : []),
    { label: "Se queda", seconds: timing.stay },
    { label: "Salida", seconds: timing.exit },
  ];

  return (
    <section className={styles.section} aria-labelledby={titleId}>
      <div className={styles.header}>
        <h3 id={titleId} className={styles.title}>
          Tiempo
        </h3>
        <Button
          size="sm"
          className={styles.replay}
          onClick={restartNotificationLoop}
        >
          <RotateCcw aria-hidden="true" />
          Ver de nuevo
        </Button>
      </div>
      <div className={styles.bar} aria-hidden="true">
        <div
          className={styles.entry}
          style={{ width: `${widths.entry}%`, background: accent }}
        />
        {notification.isLoading && (
          <div
            className={styles.loading}
            style={{ width: `${widths.loading}%` }}
          />
        )}
        <div className={styles.stay} />
        <div
          className={styles.exit}
          style={{ width: `${widths.exit}%`, background: accent }}
        />
        <div ref={headRef} className={styles.head} />
      </div>
      <dl className={styles.phases}>
        {phases.map(({ label, seconds }) => (
          <div key={label} className={styles.phase}>
            <dt>{label}</dt>
            <dd>{formatSeconds(seconds)}</dd>
          </div>
        ))}
        <div className={styles.phase} data-total>
          <dt>Total</dt>
          <dd>{formatSeconds(timing.total)}</dd>
        </div>
      </dl>
      <Slider
        label="Tiempo que se queda"
        value={staySeconds}
        min={STAY_SECONDS.min}
        max={stayMax}
        step={1}
        valueText={formatSeconds(staySeconds)}
        onChange={(seconds) =>
          edit({ staySeconds: seconds }, MERGE_KEYS.staySeconds)
        }
      />
      {stayMax < STAY_SECONDS.max && (
        <p className={styles.hint}>
          Puede quedarse hasta {formatSeconds(stayMax)}: si no, no cabe en el{" "}
          {where}.
        </p>
      )}
    </section>
  );
};

export default NotificationTiming;
