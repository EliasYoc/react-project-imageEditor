import { RefreshCw } from "lucide-react";
import type { MenuItem } from "../../../components/ui/Menu";
import { toastStore } from "../../../components/ui/Toast";
import { UPDATE_CHECK_MESSAGES } from "../constants/updateCheckMessages";
import { useUpdateStore } from "../stores/updateStore";
import { checkForUpdates } from "../utils/registerUpdates";

const checkForUpdatesAndNotify = async () => {
  const { kind, title } = UPDATE_CHECK_MESSAGES[await checkForUpdates()];
  toastStore.getState().show(kind, title);
};

/**
 * La opción "Buscar actualizaciones" del menú ⋮: la app solo pregunta sola al
 * abrirse, al volver a ella y cada hora, así que una versión recién publicada
 * puede tardar en ofrecer "Actualizar". Un aviso dice lo que encontró.
 *
 * Devuelve `null` si no hay service worker (no hay nada que buscar).
 */
export const useCheckForUpdatesItem = (): MenuItem | null => {
  const canCheck = useUpdateStore((state) => state.canCheck);
  const isChecking = useUpdateStore((state) => state.isChecking);
  if (!canCheck) return null;
  return {
    label: isChecking ? "Buscando actualizaciones…" : "Buscar actualizaciones",
    icon: RefreshCw,
    disabled: isChecking,
    onSelect: () => void checkForUpdatesAndNotify(),
  };
};
