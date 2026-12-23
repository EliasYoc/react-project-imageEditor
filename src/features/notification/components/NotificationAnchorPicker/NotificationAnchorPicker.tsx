import { ToggleGroup } from "radix-ui";
import { Section } from "../../../../components/ui/Section";
import { notificationPlacement } from "../../../../editor/elements/notification/notificationPlacement";
import type { NotificationElement } from "../../../../editor/model/types";
import { editorStore } from "../../../../editor/store/editorStore";
import type { ToastAnchor } from "../../../../lib/canvasToast/toastTypes";
import { NOTIFICATION_ANCHORS } from "../../constants/notificationOptions";
import styles from "./NotificationAnchorPicker.module.css";

const ANCHORS = Object.entries(NOTIFICATION_ANCHORS) as [ToastAnchor, string][];

/** La lleva a esa posición, a un margen del borde y sin girar. */
const placeAt = (notification: NotificationElement, anchor: ToastAnchor) => {
  const { canvasSize, editNotification } = editorStore.getState();
  editNotification(notification.id, {
    anchor,
    ...notificationPlacement(anchor, canvasSize, notification.scale),
  });
};

interface NotificationAnchorPickerProps {
  notification: NotificationElement;
}

/**
 * «Posición»: las 6 posiciones (arriba o abajo; a la izquierda, al centro o
 * a la derecha). Las de abajo se abren hacia arriba. Después se puede
 * arrastrar a cualquier sitio.
 */
const NotificationAnchorPicker = ({
  notification,
}: NotificationAnchorPickerProps) => (
  <Section title="Posición" variant="subtle" className={styles.section}>
    <div className={styles.row}>
      <ToggleGroup.Root
        type="single"
        aria-label="Posición"
        className={styles.grid}
        value={notification.anchor}
        onValueChange={(anchor) =>
          anchor && placeAt(notification, anchor as ToastAnchor)
        }
      >
        {ANCHORS.map(([anchor, label]) => (
          <ToggleGroup.Item
            key={anchor}
            value={anchor}
            aria-label={label}
            className={styles.anchor}
            data-anchor={anchor}
          >
            <span className={styles.pill} />
          </ToggleGroup.Item>
        ))}
      </ToggleGroup.Root>
      <div className={styles.caption}>
        <span className={styles.current}>
          {NOTIFICATION_ANCHORS[notification.anchor]}
        </span>
        <span className={styles.hint}>
          Después puedes arrastrarla a donde quieras.
        </span>
      </div>
    </div>
  </Section>
);

export default NotificationAnchorPicker;
