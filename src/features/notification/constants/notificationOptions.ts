import {
  CircleCheck,
  CircleDashed,
  CircleX,
  Clock,
  Info,
  MessageSquareText,
  Palette,
  Moon,
  Sun,
  TriangleAlert,
} from "lucide-react";
import type { IconComponent } from "../../../components/ui/Button";
import type { SegmentedItem } from "../../../components/ui/Segmented";
import type {
  ToastAnchor,
  ToastKind,
  ToastTheme,
} from "../../../lib/canvasToast/toastTypes";

/** Los tipos, en el orden del panel. */
export const NOTIFICATION_KINDS: readonly {
  value: ToastKind;
  label: string;
  icon: IconComponent;
}[] = [
  { value: "success", label: "Éxito", icon: CircleCheck },
  { value: "error", label: "Error", icon: CircleX },
  { value: "warning", label: "Aviso", icon: TriangleAlert },
  { value: "info", label: "Info", icon: Info },
  { value: "none", label: "Ninguno", icon: CircleDashed },
];

/** Las pestañas del panel: qué dice, cuándo sale y cómo se ve. */
export type NotificationTab = "message" | "timing" | "style";

export const NOTIFICATION_TABS: readonly SegmentedItem<NotificationTab>[] = [
  { value: "message", label: "Mensaje", icon: MessageSquareText },
  { value: "timing", label: "Tiempo", icon: Clock },
  { value: "style", label: "Estilo", icon: Palette },
];

/** Las posiciones, en el orden de la rejilla (3 arriba y 3 abajo). */
export const NOTIFICATION_ANCHORS: Record<ToastAnchor, string> = {
  "top-left": "Arriba, a la izquierda",
  "top-center": "Arriba, al centro",
  "top-right": "Arriba, a la derecha",
  "bottom-left": "Abajo, a la izquierda",
  "bottom-center": "Abajo, al centro",
  "bottom-right": "Abajo, a la derecha",
};

export const NOTIFICATION_THEMES: readonly SegmentedItem<ToastTheme>[] = [
  { value: "light", label: "Claro", icon: Sun },
  { value: "dark", label: "Oscuro", icon: Moon },
];

/** El nombre de cada tono, en el orden de `TOAST_KIND_TONES`. */
export const TONE_LABELS: Record<
  ToastKind,
  readonly [string, string, string, string]
> = {
  success: ["Verde", "Esmeralda", "Lima", "Bosque"],
  error: ["Rojo", "Carmesí", "Granate", "Coral"],
  warning: ["Ámbar", "Naranja", "Mostaza", "Ocre"],
  info: ["Azul", "Celeste", "Índigo", "Cian"],
  none: ["Gris", "Violeta", "Rosa", "Turquesa"],
};

/** Dónde van las notificaciones: cambia los textos del panel. */
export type NotificationPlace = "canvas" | "audio" | "video";

export const NOTIFICATION_PLACES: Record<
  NotificationPlace,
  { title: string; where: string; media: string | null }
> = {
  canvas: { title: "Notificaciones del lienzo", where: "lienzo", media: null },
  audio: {
    title: "Notificaciones en el audio",
    where: "audio",
    media: "Audio",
  },
  video: {
    title: "Notificaciones en el video",
    where: "video",
    media: "Video",
  },
};

/** Lo más largo que se puede escribir en cada texto. */
export const TEXT_LIMITS = { title: 40, description: 120, loadingText: 30 };

/** Las claves para juntar en un paso del historial un gesto seguido. */
export const MERGE_KEYS = {
  title: "notification-title",
  description: "notification-description",
  loadingText: "notification-loading-text",
  loadingSeconds: "notification-loading-seconds",
  startSeconds: "notification-start",
  staySeconds: "notification-stay",
};
