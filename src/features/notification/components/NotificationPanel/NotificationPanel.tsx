import { Bell } from "lucide-react";
import { useLayoutEffect, useState } from "react";
import { Panel } from "../../../../components/ui/Panel";
import { Segmented } from "../../../../components/ui/Segmented";
import { keepAnimationsRunning } from "../../../../editor/stage/animationClock";
import { useSheetInset } from "../../../../editor/stage/useSheetInset";
import { DESKTOP_QUERY, useMediaQuery } from "../../../../hooks/useMediaQuery";
import {
  editorStore,
  useEditorStore,
} from "../../../../editor/store/editorStore";
import {
  selectNotifications,
  selectVideo,
} from "../../../../editor/store/selectors";
import { rgbToCss } from "../../../../lib/canvasToast/toastColors";
import { addNotificationAfterLast } from "../../utils/addNotificationAfterLast";
import { notificationPanelColor } from "../../utils/notificationPanelColor";
import { showNotificationInVideo } from "../../utils/showNotificationInVideo";
import {
  NOTIFICATION_TABS,
  type NotificationTab,
} from "../../constants/notificationOptions";
import { useRestoreEmptyTitle } from "../../hooks/useRestoreEmptyTitle";
import { useStickyTabs } from "../../hooks/useStickyTabs";
import NotificationAnchorPicker from "../NotificationAnchorPicker/NotificationAnchorPicker";
import NotificationColors from "../NotificationColors/NotificationColors";
import NotificationKindPicker from "../NotificationKindPicker/NotificationKindPicker";
import NotificationSequence from "../NotificationSequence/NotificationSequence";
import NotificationStartSlider from "../NotificationStartSlider/NotificationStartSlider";
import NotificationStaySlider from "../NotificationStaySlider/NotificationStaySlider";
import NotificationTexts from "../NotificationTexts/NotificationTexts";
import NotificationTiming from "../NotificationTiming/NotificationTiming";
import styles from "./NotificationPanel.module.css";

/** Cuánto se ve el color de la notificación en el brillo de arriba del panel. */
const GLOW_OPACITY = 0.3;

/**
 * Deja de editar. En un video, lo lleva al momento en que la notificación
 * editada ya está abierta, para verla quieta donde va.
 */
const closeEditing = () => {
  const state = editorStore.getState();
  const edited = selectNotifications(state).find(
    (notification) => notification.id === state.editingNotificationId
  );
  state.stopNotificationEditing();
  if (edited) showNotificationInVideo(edited);
};

/**
 * El panel de la notificación que se edita: sus notificaciones en el tiempo,
 * el tipo, los textos, la posición, los colores y el tiempo. Mientras está
 * abierto, la que se edita se repite en el lienzo (las demás no se ven) y un
 * video en marcha se pausa. En el móvil, el documento se achica encima de la
 * hoja para que se vea lo que se cambia.
 */
const NotificationPanel = () => {
  const editingId = useEditorStore((state) => state.editingNotificationId);
  const notifications = useEditorStore(selectNotifications);
  const isDesktop = useMediaQuery(DESKTOP_QUERY);
  const [body, setBody] = useState<HTMLDivElement | null>(null);
  const [tab, setTab] = useState<NotificationTab>("message");
  // Al abrirse, empieza siempre en «Mensaje»; al pasar a otra notificación
  // con el panel abierto, sigue en la misma pestaña.
  const [wasOpen, setWasOpen] = useState(false);
  const index = notifications.findIndex(({ id }) => id === editingId);
  const notification = notifications[index] ?? null;
  const isOpen = notification !== null;
  if (isOpen !== wasOpen) {
    setWasOpen(isOpen);
    if (isOpen) setTab("message");
  }
  useRestoreEmptyTitle(notification?.id ?? null);
  useSheetInset(isDesktop ? null : body);
  const { sectionRef, barRef } = useStickyTabs(body, tab);

  // Antes de que el panel cuente como capa abierta (lo hace en un
  // `useEffect`): así la pausa de las capas no para el video para luego
  // reanudarlo. Se pausa aquí, y sigue el reloj de la página, que mueve la
  // notificación que se repite.
  useLayoutEffect(() => {
    if (!isOpen) return;
    selectVideo(editorStore.getState())?.element.pause();
    return keepAnimationsRunning();
  }, [isOpen]);

  /** «Añadir otra después»: la añade y vuelve a «Mensaje». */
  const addAndShowMessage = () => {
    void addNotificationAfterLast();
    setTab("message");
  };

  const title =
    notifications.length > 1
      ? `Notificación ${index + 1} de ${notifications.length}`
      : "Notificación";

  return (
    <Panel
      open={isOpen}
      onOpenChange={(open) => !open && closeEditing()}
      title={title}
      icon={Bell}
      isCompactSheet
      glowColor={
        notification
          ? rgbToCss(notificationPanelColor(notification), GLOW_OPACITY)
          : undefined
      }
    >
      {notification && (
        <div ref={setBody} className={styles.body}>
          <NotificationSequence index={index} onAdd={addAndShowMessage} />
          <div ref={sectionRef} className={styles.tabbed}>
            <div ref={barRef} className={styles.tabs}>
              <Segmented
                label="Qué editar"
                size="sm"
                value={tab}
                onChange={setTab}
                items={NOTIFICATION_TABS}
              />
            </div>
            <div className={styles.content}>
              {tab === "message" && (
                <>
                  <NotificationKindPicker
                    notification={notification}
                    index={index}
                  />
                  <NotificationTexts notification={notification} />
                </>
              )}
              {tab === "timing" && (
                <>
                  <NotificationStartSlider index={index} />
                  <NotificationStaySlider index={index} />
                  <NotificationTiming notification={notification} />
                </>
              )}
              {tab === "style" && (
                <>
                  <NotificationAnchorPicker notification={notification} />
                  <NotificationColors notification={notification} />
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </Panel>
  );
};

export default NotificationPanel;
