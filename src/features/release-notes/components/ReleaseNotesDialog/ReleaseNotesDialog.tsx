import { Megaphone } from "lucide-react";
import { VisuallyHidden } from "radix-ui";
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
  type ChangeKind,
  type ChangeText,
} from "../../constants/releaseNotes";
import styles from "./ReleaseNotesDialog.module.css";

// Una fecha sin hora se lee como UTC: sin `timeZone`, en América saldría el
// día anterior.
const DATE_FORMAT = new Intl.DateTimeFormat("es", {
  day: "numeric",
  month: "long",
  timeZone: "UTC",
});

const CHANGE_KINDS = Object.keys(CHANGE_KIND_LABELS) as ChangeKind[];

/** El texto de un cambio, con el icono de cada control junto a su nombre. */
const ChangeDescription = ({ text }: { text: ChangeText }) =>
  text.map((part, index) => {
    if (typeof part === "string") return part;
    const { icon: Icon, name } = part;
    return (
      <span key={index} className={styles.control}>
        <Icon aria-hidden="true" />
        {name}
      </span>
    );
  });

/**
 * Las últimas novedades de la app, por fecha, con lo que cambió en cada una.
 * El fondo de cada cambio dice su tipo, y la leyenda junto al título, qué color
 * es cada uno.
 */
const ReleaseNotesDialog = () => {
  const closeDialog = useUiStore((state) => state.closeDialog);

  return (
    <Dialog
      open
      onOpenChange={(open) => !open && closeDialog()}
      title="Novedades"
      icon={Megaphone}
      titleAside={
        // El lector de pantalla no la necesita: oye el tipo en cada cambio.
        <div className={styles.legend} aria-hidden="true">
          {CHANGE_KINDS.map((kind) => (
            <span key={kind} className={styles.kind} data-kind={kind}>
              {CHANGE_KIND_LABELS[kind]}
            </span>
          ))}
        </div>
      }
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
              {changes.map(({ kind, text }, index) => (
                <li key={index} className={styles.change} data-kind={kind}>
                  <VisuallyHidden.Root>
                    {CHANGE_KIND_LABELS[kind]}:{" "}
                  </VisuallyHidden.Root>
                  <ChangeDescription text={text} />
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
