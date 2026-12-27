import { ChevronLeft, ChevronRight } from "lucide-react";
import { IconButton } from "../../../../components/ui/Button";
import { ToolbarButton } from "../../../../components/ui/Toolbar";
import { stopNotificationPreview } from "../../../../editor/stage/notificationClock";
import {
  editorStore,
  useEditorStore,
} from "../../../../editor/store/editorStore";
import { selectNotifications } from "../../../../editor/store/selectors";
import { showNotificationInVideo } from "../../utils/showNotificationInVideo";

const STEPS = {
  previous: { icon: ChevronLeft, label: "Notificación anterior", offset: -1 },
  next: { icon: ChevronRight, label: "Siguiente notificación", offset: 1 },
} as const;

interface NotificationStepButtonProps {
  direction: keyof typeof STEPS;
}

/**
 * ‹ o › en la barra de la notificación seleccionada: elige la anterior o la
 * siguiente en el tiempo, que se ve quieta y abierta (en un video, salta a
 * su momento). Sale con dos o más; en la primera o la última, el que no
 * lleva a ninguna se desactiva.
 */
const NotificationStepButton = ({ direction }: NotificationStepButtonProps) => {
  const { icon, label, offset } = STEPS[direction];
  const target = useEditorStore((state) => {
    const notifications = selectNotifications(state);
    const index = notifications.findIndex(
      ({ id }) => id === state.selectedElementId
    );
    if (index === -1 || notifications.length < 2) return undefined;
    return notifications[index + offset] ?? null;
  });
  if (target === undefined) return null;
  return (
    <ToolbarButton>
      <IconButton
        size="sm"
        icon={icon}
        aria-label={label}
        disabled={target === null}
        onClick={() => {
          if (!target) return;
          // Con el ▶ en marcha se vería la de su momento, no la elegida.
          stopNotificationPreview();
          editorStore.getState().selectElement(target.id);
          showNotificationInVideo(target);
        }}
      />
    </ToolbarButton>
  );
};

export default NotificationStepButton;
