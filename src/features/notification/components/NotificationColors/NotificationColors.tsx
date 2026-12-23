import { Plus } from "lucide-react";
import { useState } from "react";
import { ColorPopover } from "../../../../components/ui/ColorPopover";
import { Section } from "../../../../components/ui/Section";
import { Segmented } from "../../../../components/ui/Segmented";
import type {
  NotificationAccent,
  NotificationElement,
  Rgba,
} from "../../../../editor/model/types";
import { editorStore } from "../../../../editor/store/editorStore";
import {
  TOAST_KIND_COLORS,
  TOAST_SWATCHES,
  rgbToCss,
  type ToastSwatch,
} from "../../../../lib/canvasToast/toastColors";
import type { ToastTheme } from "../../../../lib/canvasToast/toastTypes";
import {
  MERGE_KEYS,
  NOTIFICATION_THEMES,
  SWATCH_LABELS,
} from "../../constants/notificationOptions";
import styles from "./NotificationColors.module.css";

const SWATCHES = Object.entries(SWATCH_LABELS) as [ToastSwatch, string][];

/** El color con el que se abre «Más colores» la primera vez. */
const FIRST_CUSTOM_COLOR: Rgba = { r: 255, g: 122, b: 0, a: 1 };

/** «Más colores» antes de elegir uno: todos los colores en un círculo. */
const CONIC_RAINBOW =
  "conic-gradient(#f43f5e, #f59e0b, #22c55e, #06b6d4, #6366f1, #d946ef, #f43f5e)";

interface NotificationColorsProps {
  notification: NotificationElement;
}

/**
 * «Colores»: fondo claro u oscuro, y el color del icono y del título (el del
 * tipo, uno de la paleta u otro con «Más colores»). Si el elegido se lee
 * mal sobre el fondo, al pintarla se oscurece o aclara lo justo.
 */
const NotificationColors = ({ notification }: NotificationColorsProps) => {
  const [customAnchor, setCustomAnchor] = useState<HTMLElement | null>(null);
  const { id, theme, accent, kind } = notification;
  const edit = (patch: Partial<NotificationElement>, mergeKey?: string) =>
    editorStore.getState().editNotification(id, patch, mergeKey);
  const pick = (next: NotificationAccent, mergeKey?: string) =>
    edit({ accent: next }, mergeKey);
  const customColor =
    accent.source === "custom" ? accent.color : FIRST_CUSTOM_COLOR;
  const isPicked = (swatch: ToastSwatch) =>
    accent.source === "swatch" && accent.swatch === swatch;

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
      <div role="radiogroup" aria-label="Color" className={styles.swatches}>
        <button
          type="button"
          role="radio"
          aria-checked={accent.source === "kind"}
          aria-label="Color del tipo"
          className={styles.swatch}
          data-theme={theme}
          style={{ background: rgbToCss(TOAST_KIND_COLORS[kind][theme]) }}
          onClick={() => pick({ source: "kind" })}
        >
          A
        </button>
        {SWATCHES.map(([swatch, label]) => (
          <button
            key={swatch}
            type="button"
            role="radio"
            aria-checked={isPicked(swatch)}
            aria-label={label}
            className={styles.swatch}
            style={{ background: rgbToCss(TOAST_SWATCHES[swatch][theme]) }}
            onClick={() => pick({ source: "swatch", swatch })}
          />
        ))}
        <button
          type="button"
          role="radio"
          aria-checked={accent.source === "custom"}
          aria-label="Más colores"
          aria-haspopup="dialog"
          aria-expanded={customAnchor !== null}
          className={styles.swatch}
          style={{
            background:
              accent.source === "custom"
                ? rgbToCss(accent.color)
                : CONIC_RAINBOW,
          }}
          onClick={(event) => {
            setCustomAnchor(event.currentTarget);
            if (accent.source !== "custom") {
              pick({ source: "custom", color: customColor });
            }
          }}
        >
          <Plus aria-hidden="true" />
        </button>
      </div>
      <ColorPopover
        label="Más colores"
        anchor={customAnchor}
        onClose={() => setCustomAnchor(null)}
        color={customColor}
        onChange={(color) =>
          pick({ source: "custom", color }, MERGE_KEYS.customColor)
        }
      />
    </Section>
  );
};

export default NotificationColors;
