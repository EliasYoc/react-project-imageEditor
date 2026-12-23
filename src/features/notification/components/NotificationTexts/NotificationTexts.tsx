import type { Ref } from "react";
import type { NotificationElement } from "../../../../editor/model/types";
import { editorStore } from "../../../../editor/store/editorStore";
import { MERGE_KEYS, TEXT_LIMITS } from "../../constants/notificationOptions";
import NotificationTextField from "../NotificationTextField/NotificationTextField";
import styles from "./NotificationTexts.module.css";

interface NotificationTextsProps {
  notification: NotificationElement;
  /** El campo del título, para darle el foco desde fuera. */
  titleRef?: Ref<HTMLInputElement>;
}

/**
 * El título (obligatorio) y la descripción (sin ella, solo sale la cápsula).
 * Un título vacío vuelve al de antes al cerrar el panel (ver
 * `NotificationPanel`).
 */
const NotificationTexts = ({
  notification,
  titleRef,
}: NotificationTextsProps) => {
  const edit = (patch: Partial<NotificationElement>, mergeKey: string) =>
    editorStore.getState().editNotification(notification.id, patch, mergeKey);
  return (
    <div className={styles.texts}>
      <NotificationTextField
        label="Título"
        value={notification.title}
        maxLength={TEXT_LIMITS.title}
        placeholder="Escribe un título"
        error={
          notification.title.trim() === "" ? "El título es obligatorio." : null
        }
        onChange={(title) => edit({ title }, MERGE_KEYS.title)}
        inputRef={titleRef}
      />
      <NotificationTextField
        label={
          <>
            Descripción <span>(opcional)</span>
          </>
        }
        value={notification.description}
        maxLength={TEXT_LIMITS.description}
        placeholder="Si la dejas vacía, solo sale el título"
        isMultiline
        onChange={(description) =>
          edit({ description }, MERGE_KEYS.description)
        }
      />
    </div>
  );
};

export default NotificationTexts;
