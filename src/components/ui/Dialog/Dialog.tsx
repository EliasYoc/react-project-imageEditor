import { AlertDialog, Dialog as RadixDialog } from "radix-ui";
import type { ReactNode } from "react";
import { Button, type IconComponent } from "../Button";
import { useCountOpenOverlay } from "../openOverlays";
import { useReturnFocus } from "../useReturnFocus";
import styles from "./Dialog.module.css";
import { useFitVisibleArea } from "./useFitVisibleArea";

export interface DialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  /**
   * Delante del título: el icono del botón o la opción de menú que lo abre
   * (solo a la vista; el nombre del diálogo es el título).
   */
  icon?: IconComponent;
  /**
   * A la derecha del título (p. ej. una leyenda); si no cabe, debajo. No es
   * parte del nombre del diálogo.
   */
  titleAside?: ReactNode;
  description?: string;
  children: ReactNode;
}

/**
 * Diálogo modal centrado (p. ej. exportar): foco atrapado, Escape y tocar
 * fuera lo cierran, y el foco vuelve al botón que lo abrió. El teclado del
 * móvil no lo tapa.
 */
export function Dialog({
  open,
  onOpenChange,
  title,
  icon: Icon,
  titleAside,
  description,
  children,
}: DialogProps) {
  const returnFocus = useReturnFocus();
  const visibleArea = useFitVisibleArea();
  useCountOpenOverlay(open);
  const heading = (
    <RadixDialog.Title className={styles.title}>
      {Icon && <Icon aria-hidden="true" />}
      {title}
    </RadixDialog.Title>
  );
  return (
    <RadixDialog.Root open={open} onOpenChange={onOpenChange}>
      <RadixDialog.Portal>
        <RadixDialog.Overlay className={styles.overlay} />
        <RadixDialog.Content
          className={styles.content}
          {...(!description && { "aria-describedby": undefined })}
          {...returnFocus}
          {...visibleArea}
        >
          {titleAside ? (
            <div className={styles.titleRow}>
              {heading}
              {titleAside}
            </div>
          ) : (
            heading
          )}
          {description && (
            <RadixDialog.Description className={styles.description}>
              {description}
            </RadixDialog.Description>
          )}
          {children}
        </RadixDialog.Content>
      </RadixDialog.Portal>
    </RadixDialog.Root>
  );
}

/** Botones al pie de un diálogo, alineados a la derecha. */
export const DialogActions = ({ children }: { children: ReactNode }) => (
  <div className={styles.actions}>{children}</div>
);

/** Cierra el diálogo que lo contiene (envuelve un botón). */
export const DialogClose = RadixDialog.Close;

export interface ConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel?: string;
  onConfirm: () => void;
  /** Al pulsar el botón de cancelar (cerrar con Escape no lo llama). */
  onCancel?: () => void;
  /** La acción destruye algo (botón rojo). */
  isDestructive?: boolean;
}

/**
 * Confirmación antes de algo que el usuario podría lamentar. Es un
 * `alertdialog`: el foco empieza en "Cancelar" y tocar fuera no confirma.
 */
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  cancelLabel = "Cancelar",
  onConfirm,
  onCancel,
  isDestructive = false,
}: ConfirmDialogProps) {
  const returnFocus = useReturnFocus();
  useCountOpenOverlay(open);
  return (
    <AlertDialog.Root open={open} onOpenChange={onOpenChange}>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className={styles.overlay} />
        <AlertDialog.Content className={styles.content} {...returnFocus}>
          <AlertDialog.Title className={styles.title}>
            {title}
          </AlertDialog.Title>
          <AlertDialog.Description className={styles.description}>
            {description}
          </AlertDialog.Description>
          <div className={styles.actions}>
            <AlertDialog.Cancel asChild>
              <Button size="sm" onClick={onCancel}>
                {cancelLabel}
              </Button>
            </AlertDialog.Cancel>
            <AlertDialog.Action asChild>
              <Button
                size="sm"
                variant={isDestructive ? "danger" : "primary"}
                onClick={onConfirm}
              >
                {confirmLabel}
              </Button>
            </AlertDialog.Action>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
