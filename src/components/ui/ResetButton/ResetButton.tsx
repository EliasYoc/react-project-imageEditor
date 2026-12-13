import { RotateCcw } from "lucide-react";
import { useState } from "react";
import { IconButton } from "../Button";
import { ConfirmDialog } from "../Dialog";

export interface ResetButtonProps {
  /** La pregunta del diálogo, p. ej. «¿Restablecer el degradado?». */
  confirmTitle: string;
  /** Vuelve a los valores de partida (solo si se confirma). */
  onReset: () => void;
  /** Ya está como empieza: no hay nada que restablecer. */
  disabled?: boolean;
}

/**
 * «Restablecer» (↺): antes de volver a los valores de partida pregunta si
 * se está seguro, porque se pierden los ajustes hechos. No es destructivo
 * (se puede deshacer), así que el botón del diálogo no va en rojo.
 */
export const ResetButton = ({
  confirmTitle,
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
        description="Volverá a como empieza y perderás los ajustes que hiciste. Podrás recuperarlos con Deshacer."
        confirmLabel="Restablecer"
        onConfirm={onReset}
      />
    </>
  );
};
