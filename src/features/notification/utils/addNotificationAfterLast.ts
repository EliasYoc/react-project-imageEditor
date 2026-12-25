import { ensureNotificationFonts } from "../../../editor/elements/notification/notificationPaint";
import { editorStore } from "../../../editor/store/editorStore";

/**
 * Pone una notificación detrás de la última, seleccionada y en modo Texto,
 * y abre su panel. Antes carga su fuente: así sale entera desde el primer
 * momento. No hace nada si no cabe (ver `selectCanAddNotification`).
 */
export const addNotificationAfterLast = async () => {
  await ensureNotificationFonts();
  const { addNotification, setMode, startNotificationEditing } =
    editorStore.getState();
  const id = addNotification();
  if (!id) return;
  setMode("text");
  startNotificationEditing(id);
};
