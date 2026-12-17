import { uiStore } from "../../../app/uiStore";
import { toast } from "../../../components/ui/Toast";
import { releaseNotesStore } from "../stores/releaseNotesStore";
import { loadReleaseNotesDialog } from "./loadReleaseNotesDialog";

/**
 * Abre las novedades (desde el aviso, el inicio o el menú ⋮) y las da por
 * vistas. Las descarga antes de abrir el diálogo: si falla (sin conexión y sin
 * la app guardada), sale un aviso en vez de romper la página.
 */
export const openReleaseNotes = async () => {
  try {
    await loadReleaseNotesDialog();
  } catch (error) {
    console.error(error);
    toast.error("No se pudieron abrir las novedades");
    return;
  }
  releaseNotesStore.getState().markAsSeen();
  uiStore.getState().openDialog("releaseNotes");
};
