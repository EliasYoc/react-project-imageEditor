import { Switch, ToggleGroup } from "radix-ui";
import { useId } from "react";
import { Section } from "../../../../components/ui/Section";
import { Slider } from "../../../../components/ui/Slider";
import { NOTIFICATION_TEXTS } from "../../../../editor/elements/notification/notificationDefaults";
import type { NotificationElement } from "../../../../editor/model/types";
import { restartNotificationLoop } from "../../../../editor/stage/notificationClock";
import { editorStore } from "../../../../editor/store/editorStore";
import {
  TOAST_KIND_TONES,
  rgbToCss,
} from "../../../../lib/canvasToast/toastColors";
import { LOADING_SECONDS } from "../../../../lib/canvasToast/toastTiming";
import type { ToastKind } from "../../../../lib/canvasToast/toastTypes";
import {
  MERGE_KEYS,
  NOTIFICATION_KINDS,
  TEXT_LIMITS,
} from "../../constants/notificationOptions";
import { useRoomToGrow } from "../../hooks/useRoomToGrow";
import { formatSeconds } from "../../utils/formatNotificationTime";
import NotificationTextField from "../NotificationTextField/NotificationTextField";
import styles from "./NotificationKindPicker.module.css";

/**
 * Cambia el tipo. Los textos que el usuario no ha tocado (los del tipo de
 * antes) pasan a los del nuevo.
 */
const pickKind = (notification: NotificationElement, kind: ToastKind) => {
  const before = NOTIFICATION_TEXTS[notification.kind];
  const after = NOTIFICATION_TEXTS[kind];
  editorStore.getState().editNotification(notification.id, {
    kind,
    title:
      notification.title === before.title ? after.title : notification.title,
    description:
      notification.description === before.description
        ? after.description
        : notification.description,
  });
  restartNotificationLoop();
};

interface NotificationKindPickerProps {
  notification: NotificationElement;
  index: number;
}

/**
 * «Tipo»: Éxito, Error, Aviso o Info, y el interruptor «Empieza cargando»
 * con su texto y cuánto gira el círculo.
 */
const NotificationKindPicker = ({
  notification,
  index,
}: NotificationKindPickerProps) => {
  const switchId = useId();
  const room = useRoomToGrow(index);
  const { id, isLoading, loadingSeconds } = notification;
  const edit = (patch: Partial<NotificationElement>, mergeKey?: string) =>
    editorStore.getState().editNotification(id, patch, mergeKey);
  // En medios segundos, sin que deje fuera del audio o del video a ninguna.
  const loadingMax = Math.max(
    LOADING_SECONDS.min,
    Math.min(LOADING_SECONDS.max, Math.floor((loadingSeconds + room) * 2) / 2)
  );

  return (
    <Section title="Tipo" variant="subtle" className={styles.section}>
      <ToggleGroup.Root
        type="single"
        aria-label="Tipo"
        className={styles.kinds}
        value={notification.kind}
        // Volver a pulsar el elegido no lo deselecciona (llegaría "").
        onValueChange={(kind) =>
          kind && pickKind(notification, kind as ToastKind)
        }
      >
        {NOTIFICATION_KINDS.map(({ value, label, icon: Icon }) => (
          <ToggleGroup.Item key={value} value={value} className={styles.kind}>
            <span
              className={styles.tile}
              style={{ color: rgbToCss(TOAST_KIND_TONES[value][0].light) }}
            >
              <Icon aria-hidden="true" />
            </span>
            <span className={styles.label}>{label}</span>
          </ToggleGroup.Item>
        ))}
      </ToggleGroup.Root>

      <div className={styles.switchRow}>
        <label htmlFor={switchId} className={styles.switchText}>
          <span>Empieza cargando</span>
          <span className={styles.switchHint}>
            Un círculo gira y después sale el mensaje.
          </span>
        </label>
        <Switch.Root
          id={switchId}
          className={styles.switch}
          checked={isLoading}
          onCheckedChange={(checked) => {
            edit({ isLoading: checked });
            restartNotificationLoop();
          }}
        >
          <Switch.Thumb className={styles.thumb} />
        </Switch.Root>
      </div>

      {isLoading && (
        <div className={styles.loading}>
          <NotificationTextField
            label="Texto mientras carga"
            value={notification.loadingText}
            maxLength={TEXT_LIMITS.loadingText}
            onChange={(loadingText) =>
              edit({ loadingText }, MERGE_KEYS.loadingText)
            }
          />
          <Slider
            label="Cuánto carga"
            value={loadingSeconds}
            min={LOADING_SECONDS.min}
            max={loadingMax}
            step={0.5}
            valueText={formatSeconds(loadingSeconds)}
            onChange={(seconds) =>
              edit({ loadingSeconds: seconds }, MERGE_KEYS.loadingSeconds)
            }
          />
        </div>
      )}
    </Section>
  );
};

export default NotificationKindPicker;
