import { Section } from "../../../../components/ui/Section";
import { Segmented } from "../../../../components/ui/Segmented";
import { SwitchRow } from "../../../../components/ui/SwitchRow";
import { hasVisibleTone } from "../../../../editor/elements/notification/notificationPaint";
import type { NotificationElement } from "../../../../editor/model/types";
import { editorStore } from "../../../../editor/store/editorStore";
import {
  TOAST_KIND_TONES,
  rgbToCss,
  toneVariant,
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
 * «Colores»: fondo claro u oscuro, «Color de fondo» y el tono, uno de los de
 * su tipo (verdes en Éxito, rojos en Error…). El tono va en el icono y el
 * título o, con «Color de fondo», en el fondo, con el texto en blanco o negro.
 * Todos se leen. «Ninguno» solo tiene tonos con «Color de fondo».
 */
const NotificationColors = ({ notification }: NotificationColorsProps) => {
  const { id, theme, kind, tone, hasColorBackground } = notification;
  const variant = toneVariant(theme, hasColorBackground);
  const edit = (patch: Partial<NotificationElement>) =>
    editorStore.getState().editNotification(id, patch);

  return (
    <Section title="Colores" variant="subtle" className={styles.section}>
      <div className={styles.row}>
        <Segmented
          label="Fondo"
          value={theme}
          items={NOTIFICATION_THEMES}
          size="sm"
          onChange={(next: ToastTheme) => edit({ theme: next })}
        />
        {hasVisibleTone(notification) && (
          <div role="radiogroup" aria-label="Color" className={styles.swatches}>
            {TOAST_KIND_TONES[kind].map((colors, index) => (
              <button
                key={index}
                type="button"
                role="radio"
                aria-checked={tone === index}
                aria-label={TONE_LABELS[kind][index]}
                className={styles.swatch}
                style={{ background: rgbToCss(colors[variant]) }}
                onClick={() => edit({ tone: index as ToastTone })}
              />
            ))}
          </div>
        )}
      </div>
      <SwitchRow
        label="Color de fondo"
        hint="El texto sale en blanco o negro, el que mejor se lea."
        checked={hasColorBackground}
        onCheckedChange={(checked) => edit({ hasColorBackground: checked })}
      />
    </Section>
  );
};

export default NotificationColors;
