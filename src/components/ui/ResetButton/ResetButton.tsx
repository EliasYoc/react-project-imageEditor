import { RotateCcw } from "lucide-react";
import { useState } from "react";
import { IconButton } from "../Button";
import { ConfirmDialog } from "../Dialog";

/** Para lo que va en el historial: el documento. */
const UNDOABLE_DESCRIPTION =
  "Volverá a como empieza y perderás los ajustes que hiciste. Podrás recuperarlos con Deshacer.";

export interface ResetButtonProps {
  /** La pregunta del diálogo, p. ej. «¿Restablecer el degradado?». */
  confirmTitle: string;
  /** Qué pasa al confirmar, si no se puede recuperar con Deshacer. */
  confirmDescription?: string;
  /** Vuelve a los valores de partida (solo si se confirma). */
  onReset: () => void;
  /** Ya está como empieza: no hay nada que restablecer. */
  disabled?: boolean;
}

/**
 * «Restablecer» (↺): antes de volver a los valores de partida pregunta si
 * se está seguro, porque se pierden los ajustes hechos. No es destructivo
 * (se puede deshacer, o solo toca los ajustes de un pincel), así que el botón
 * del diálogo no va en rojo.
 */
export const ResetButton = ({
  confirmTitle,
  confirmDescription = UNDOABLE_DESCRIPTION,
  onReset,
  disabled = false,
}: ResetButtonProps) => {
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  return (
    <>
      <IconButton
        icon={RotateCcw}
        aria-label="Restablecer"
        disabled={disabled}
        onClick={() => setIsConfirmOpen(true)}
      />
      <ConfirmDialog
        open={isConfirmOpen}
        onOpenChange={setIsConfirmOpen}
        title={confirmTitle}
        description={confirmDescription}
        confirmLabel="Restablecer"
        onConfirm={onReset}
      />
    </>
  );
};
