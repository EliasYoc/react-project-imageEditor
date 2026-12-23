import { Section } from "../../../../components/ui/Section";
import { Segmented } from "../../../../components/ui/Segmented";
import type { NotificationElement } from "../../../../editor/model/types";
import { editorStore } from "../../../../editor/store/editorStore";
import {
  TOAST_KIND_TONES,
  rgbToCss,
  type ToastTone,
} from "../../../../lib/canvasToast/toastColors";
import type { ToastTheme } from "../../../../lib/canvasToast/toastTypes";
import {
  NOTIFICATION_THEMES,
  TONE_LABELS,
} from "../../constants/notificationOptions";
import styles from "./NotificationColors.module.css";

interface NotificationColorsProps {
  notification: NotificationElement;
}

/**
 * «Colores»: fondo claro u oscuro, y el tono del icono y del título, uno de
 * los de su tipo (verdes en Éxito, rojos en Error…). Todos se leen sobre los
 * dos fondos. «Ninguno» no tiene color: su título va del color del texto.
 */
const NotificationColors = ({ notification }: NotificationColorsProps) => {
  const { id, theme, kind, tone } = notification;
  const edit = (patch: Partial<NotificationElement>) =>
    editorStore.getState().editNotification(id, patch);

  return (
    <Section title="Colores" variant="subtle" className={styles.section}>
      <Segmented
        label="Fondo"
        value={theme}
        items={NOTIFICATION_THEMES}
        size="sm"
        className={styles.themes}
        onChange={(next: ToastTheme) => edit({ theme: next })}
      />
      {kind !== "none" && (
        <div role="radiogroup" aria-label="Color" className={styles.swatches}>
          {TOAST_KIND_TONES[kind].map((colors, index) => (
            <button
              key={index}
              type="button"
              role="radio"
              aria-checked={tone === index}
              aria-label={TONE_LABELS[kind][index]}
              className={styles.swatch}
              style={{ background: rgbToCss(colors[theme]) }}
              onClick={() => edit({ tone: index as ToastTone })}
            />
          ))}
        </div>
      )}
    </Section>
  );
};

export default NotificationColors;
