import { Megaphone, X } from "lucide-react";
import { Button, IconButton } from "../../../../components/ui/Button";
import { ANNOUNCEMENT } from "../../constants/announcement";
import { useReleaseNotesStore } from "../../stores/releaseNotesStore";
import { openReleaseNotes } from "../../utils/openReleaseNotes";
import styles from "./ReleaseNotesNotice.module.css";

/**
 * El aviso del inicio después de actualizar la app: sale una sola vez por cada
 * novedad anunciada (`ANNOUNCEMENT`) y desaparece al abrirlo o al cerrarlo.
 */
const ReleaseNotesNotice = () => {
  const hasNews = useReleaseNotesStore((state) => state.hasNews);
  const markAsSeen = useReleaseNotesStore((state) => state.markAsSeen);
  if (!hasNews) return null;

  return (
    <div className={styles.notice}>
      <Button className={styles.open} onClick={() => void openReleaseNotes()}>
        <Megaphone aria-hidden="true" />
        <span className={styles.text}>
          <strong className={styles.title}>Novedades</strong>{" "}
          <span className={styles.summary}>{ANNOUNCEMENT.summary}</span>
        </span>
      </Button>
      <IconButton
        icon={X}
        className={styles.dismiss}
        aria-label="Cerrar el aviso de novedades"
        onClick={markAsSeen}
      />
    </div>
  );
};

export default ReleaseNotesNotice;
