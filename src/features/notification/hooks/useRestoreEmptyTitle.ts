import { useEffect } from "react";
import { editorStore } from "../../../editor/store/editorStore";
import { selectNotifications } from "../../../editor/store/selectors";
import { MERGE_KEYS } from "../constants/notificationOptions";

/** Su título ahora (null si ya no está, p. ej. al quitarla). */
const titleOf = (id: string) =>
  selectNotifications(editorStore.getState()).find(
    (notification) => notification.id === id
  )?.title ?? null;

const isBlank = (title: string) => title.trim() === "";

/**
 * El título es obligatorio: si al dejar de editar la notificación `id` (al
 * cerrar el panel o pasar a otra) está vacío, vuelve el último que tuvo.
 */
export const useRestoreEmptyTitle = (id: string | null) => {
  useEffect(() => {
    if (!id) return;
    let lastTitle = titleOf(id);
    const unsubscribe = editorStore.subscribe(() => {
      const title = titleOf(id);
      if (title !== null && !isBlank(title)) lastTitle = title;
    });
    return () => {
      unsubscribe();
      const title = titleOf(id);
      if (title === null || !isBlank(title) || lastTitle === null) return;
      editorStore
        .getState()
        .editNotification(id, { title: lastTitle }, MERGE_KEYS.title);
    };
  }, [id]);
};
