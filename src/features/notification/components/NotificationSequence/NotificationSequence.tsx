import { Plus } from "lucide-react";
import { useId, useRef } from "react";
import { Button } from "../../../../components/ui/Button";
import { notificationToneColor } from "../../../../editor/elements/notification/notificationPaint";
import {
  MAX_NOTIFICATIONS,
  notificationSlot,
} from "../../../../editor/elements/notification/notificationSequence";
import { lastNotificationEnd } from "../../../../editor/elements/notification/notificationTimeline";
import type { NotificationElement } from "../../../../editor/model/types";
import {
  editorStore,
  useEditorStore,
} from "../../../../editor/store/editorStore";
import {
  selectCanAddNotification,
  selectNotificationTimeLimit,
  selectNotifications,
} from "../../../../editor/store/selectors";
import { rgbToCss } from "../../../../lib/canvasToast/toastColors";
import {
  overflowingSlots,
  slotEnd,
  type ToastSlot,
} from "../../../../lib/canvasToast/toastSequence";
import { NOTIFICATION_PLACES } from "../../constants/notificationOptions";
import { useLoopPlayhead } from "../../hooks/useLoopPlayhead";
import { useNotificationPlace } from "../../hooks/useNotificationPlace";
import NotificationStartSlider from "../NotificationStartSlider/NotificationStartSlider";
import NotificationStaySlider from "../NotificationStaySlider/NotificationStaySlider";
import { addNotificationAfterLast } from "../../utils/addNotificationAfterLast";
import { formatClock, formatSeconds } from "../../utils/formatNotificationTime";
import styles from "./NotificationSequence.module.css";

/** Lo más estrecho que se dibuja un bloque, en px: si no, no se podría tocar. */
const MIN_BLOCK_WIDTH = 14;

/** Dónde cae `seconds` en la barra, que mide `length` segundos, en %. */
const percentOf = (seconds: number, length: number) => (seconds / length) * 100;

/** Elegir otra en la barra: se edita esa, y queda seleccionada en el lienzo. */
const editOther = (id: string) => {
  const { selectElement, startNotificationEditing } = editorStore.getState();
  selectElement(id);
  startNotificationEditing(id);
};

/**
 * Quita la que se edita y pasa a la anterior (o a la primera). Las demás no
 * se mueven.
 */
const removeEdited = (
  notifications: readonly NotificationElement[],
  index: number
) => {
  const next = notifications[index === 0 ? 1 : index - 1];
  editorStore.getState().removeElement(notifications[index].id);
  if (next) editOther(next.id);
};

/**
 * Dónde va el bloque de una notificación en la barra, que mide `length`
 * segundos. Lo que no cabe en el audio o el video no se dibuja, y uno que
 * empieza después del final se queda pegado a él, para que se vea.
 */
const blockPlace = (slot: ToastSlot, length: number) => {
  const shown = Math.max(0, Math.min(slot.duration, length - slot.start));
  return {
    left: `min(${percentOf(slot.start, length)}%, calc(100% - ${MIN_BLOCK_WIDTH}px))`,
    width: `${percentOf(shown, length)}%`,
    minWidth: MIN_BLOCK_WIDTH,
  };
};

/** El color de un bloque: el de la notificación sobre el fondo oscuro de la barra. */
const blockColor = (notification: NotificationElement) =>
  rgbToCss(
    notificationToneColor({
      ...notification,
      theme: "dark",
      hasColorBackground: false,
    })
  );

interface NotificationSequenceProps {
  index: number;
}

/**
 * La barra con todas las notificaciones en su momento (un bloque cada una),
 * «Añadir otra después» y «Quitar la N». Avisa de las que no caben enteras
 * en el audio o el video, y de cuándo ya no cabe otra.
 */
const NotificationSequence = ({ index }: NotificationSequenceProps) => {
  const notifications = useEditorStore(selectNotifications);
  const limit = useEditorStore(selectNotificationTimeLimit);
  const canAdd = useEditorStore(selectCanAddNotification);
  const place = NOTIFICATION_PLACES[useNotificationPlace()];
  const headRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const slots = notifications.map(notificationSlot);
  const lastEnd = lastNotificationEnd(notifications);
  const length = limit ?? lastEnd;
  const edited = notifications[index];
  const editedSlot = slots[index];
  useLoopPlayhead(headRef, edited.id, (seconds) =>
    seconds > editedSlot.duration
      ? null
      : percentOf(editedSlot.start + seconds, length)
  );

  const note =
    limit === null
      ? `El video dura ${formatSeconds(length)}`
      : `${place.media} de ${formatClock(limit)}`;
  const hint = !canAdd
    ? notifications.length >= MAX_NOTIFICATIONS
      ? `Ya hay ${MAX_NOTIFICATIONS} notificaciones: es el máximo.`
      : `No queda sitio en el ${place.where} para otra (quedan ${formatSeconds(Math.max(0, length - lastEnd))}).`
    : limit === null
      ? "Cada notificación sale cuando termina la anterior. El video dura hasta que termina la última."
      : null;

  return (
    <section className={styles.sequence} aria-labelledby={titleId}>
      <div className={styles.header}>
        <h3 id={titleId} className={styles.title}>
          {place.title}
        </h3>
        <span className={styles.note}>{note}</span>
      </div>
      <div className={styles.strip}>
        {notifications.map((notification, at) => (
          <button
            key={notification.id}
            type="button"
            className={styles.block}
            aria-label={`Notificación ${at + 1}, de ${formatClock(slots[at].start)} a ${formatClock(slotEnd(slots[at]))}`}
            aria-pressed={at === index}
            style={{
              ...blockPlace(slots[at], length),
              background: blockColor(notification),
            }}
            onClick={() => editOther(notification.id)}
          >
            {at + 1}
          </button>
        ))}
        <div ref={headRef} className={styles.head} aria-hidden="true" />
      </div>
      <div className={styles.scale} aria-hidden="true">
        <span>0:00</span>
        <span>{formatClock(length)}</span>
      </div>
      <NotificationStartSlider index={index} />
      <NotificationStaySlider index={index} />
      <div className={styles.actions}>
        <Button
          size="sm"
          className={styles.action}
          disabled={!canAdd}
          onClick={() => void addNotificationAfterLast()}
        >
          <Plus aria-hidden="true" />
          Añadir otra después
        </Button>
        {notifications.length > 1 && (
          <Button
            size="sm"
            className={styles.action}
            data-danger
            onClick={() => removeEdited(notifications, index)}
          >
            Quitar la {index + 1}
          </Button>
        )}
      </div>
      {hint && <p className={styles.hint}>{hint}</p>}
      {overflowingSlots(slots, limit).map((at) => (
        <p key={notifications[at].id} className={styles.warning} role="status">
          La notificación {at + 1} no cabe entera en el {place.where}: el video
          se corta al final.
        </p>
      ))}
    </section>
  );
};

export default NotificationSequence;
