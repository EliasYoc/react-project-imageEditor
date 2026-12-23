import { RotateCcw } from "lucide-react";
import { useId, useRef } from "react";
import { Button } from "../../../../components/ui/Button";
import { notificationToneColor } from "../../../../editor/elements/notification/notificationPaint";
import type { NotificationElement } from "../../../../editor/model/types";
import { restartNotificationLoop } from "../../../../editor/stage/notificationClock";
import { rgbToCss } from "../../../../lib/canvasToast/toastColors";
import { toastTiming } from "../../../../lib/canvasToast/toastTiming";
import { useLoopPlayhead } from "../../hooks/useLoopPlayhead";
import { formatSeconds } from "../../utils/formatNotificationTime";
import { timingBarPercent, timingBarWidths } from "../../utils/timingBar";
import styles from "./NotificationTiming.module.css";

interface NotificationTimingProps {
  notification: NotificationElement;
}

/**
 * «Tiempo»: una barra con la entrada, la carga, lo que se queda y la salida
 * (y una raya por donde va en el lienzo), sus segundos y el total. Cuándo
 * aparece y cuánto se queda se eligen arriba, bajo la barra de las
 * notificaciones.
 */
const NotificationTiming = ({ notification }: NotificationTimingProps) => {
  const headRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const timing = toastTiming(notification);
  const widths = timingBarWidths(timing);
  useLoopPlayhead(headRef, notification.id, (seconds) =>
    timingBarPercent(timing, widths, seconds)
  );

  const accent = rgbToCss(notificationToneColor(notification));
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
    </section>
  );
};

export default NotificationTiming;
