import { Megaphone } from "lucide-react";
import { useUiStore } from "../../../../app/uiStore";
import { Button } from "../../../../components/ui/Button";
import {
  Dialog,
  DialogActions,
  DialogClose,
} from "../../../../components/ui/Dialog";
import { Section } from "../../../../components/ui/Section";
import {
  CHANGE_KIND_LABELS,
  RELEASE_NOTES,
} from "../../constants/releaseNotes";
import styles from "./ReleaseNotesDialog.module.css";

// Una fecha sin hora se lee como UTC: sin `timeZone`, en América saldría el
// día anterior.
const DATE_FORMAT = new Intl.DateTimeFormat("es", {
  day: "numeric",
  month: "long",
  timeZone: "UTC",
});

/** Las últimas novedades de la app, por fecha, con lo que cambió en cada una. */
const ReleaseNotesDialog = () => {
  const closeDialog = useUiStore((state) => state.closeDialog);

  return (
    <Dialog
      open
      onOpenChange={(open) => !open && closeDialog()}
      title="Novedades"
      icon={Megaphone}
    >
      {/* Con foco, para desplazarla con las flechas del teclado. */}
      <div
        className={styles.notes}
        role="region"
        aria-label="Lista de novedades"
        tabIndex={0}
      >
        {RELEASE_NOTES.map(({ date, changes }) => (
          <Section
            key={date}
            title={DATE_FORMAT.format(new Date(date))}
            className={styles.note}
          >
            <ul className={styles.changes}>
              {changes.map(({ kind, text }) => (
                <li key={text} className={styles.change}>
                  <span className={styles.kind} data-kind={kind}>
                    {CHANGE_KIND_LABELS[kind]}
                  </span>
                  <span>{text}</span>
                </li>
              ))}
            </ul>
          </Section>
        ))}
      </div>
      <DialogActions>
        <DialogClose asChild>
          <Button size="sm" variant="primary">
            Entendido
          </Button>
        </DialogClose>
      </DialogActions>
    </Dialog>
  );
};

export default ReleaseNotesDialog;
