import { lazy, Suspense } from "react";
import { useUiStore } from "../../../../app/uiStore";
import { loadReleaseNotesDialog } from "../../utils/loadReleaseNotesDialog";

const ReleaseNotesDialog = lazy(loadReleaseNotesDialog);

/**
 * El sitio del diálogo «Novedades» en la app: se abre igual desde el inicio y
 * desde el editor (ver `openReleaseNotes`).
 */
const ReleaseNotes = () => {
  const isOpen = useUiStore((state) => state.dialog === "releaseNotes");
  if (!isOpen) return null;
  return (
    <Suspense fallback={null}>
      <ReleaseNotesDialog />
    </Suspense>
  );
};

export default ReleaseNotes;
