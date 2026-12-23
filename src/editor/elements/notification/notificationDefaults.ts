import type { ToastKind } from "../../../lib/canvasToast/toastTypes";

/**
 * Los textos con que empieza cada tipo. Al cambiar de tipo, el panel cambia
 * los que el usuario no ha tocado.
 */
export const NOTIFICATION_TEXTS: Record<
  ToastKind,
  { title: string; description: string }
> = {
  success: {
    title: "Cambios guardados",
    description: "Tus cambios se guardaron correctamente.",
  },
  error: {
    title: "Algo salió mal",
    description: "No pudimos guardar tus cambios. Inténtalo de nuevo.",
  },
  warning: {
    title: "Casi sin espacio",
    description: "Te queda poco almacenamiento libre.",
  },
  info: {
    title: "Nueva versión",
    description: "Hay una actualización lista para instalar.",
  },
  none: {
    title: "Nuevo mensaje",
    description: "Tienes una notificación nueva.",
  },
};

export const DEFAULT_LOADING_TEXT = "Guardando…";
export const DEFAULT_LOADING_SECONDS = 3;

/** La primera es de Éxito y se queda 7 s (lo más); las siguientes, de Info y 5 s. */
export const FIRST_NOTIFICATION = { kind: "success", staySeconds: 7 } as const;
export const NEXT_NOTIFICATION = { kind: "info", staySeconds: 5 } as const;
