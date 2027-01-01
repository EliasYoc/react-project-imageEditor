import { Redo2, Undo2 } from "lucide-react";
import { IconButton, type IconButtonProps } from "../Button";
import { Toolbar, ToolbarButton } from "../Toolbar";

export interface HistoryButtonsProps {
  /** De qué historial son, para el lector de pantalla. */
  label: string;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  /** El atajo de cada uno, para su tooltip. */
  shortcuts: { undo: string; redo: string };
  size?: IconButtonProps["size"];
  tooltipSide?: IconButtonProps["tooltipSide"];
  /** El fondo y el sitio del grupo: los pone quien lo usa. */
  className?: string;
}

/**
 * Los botones de deshacer y rehacer de un historial. Están siempre
 * (desactivados si no hay nada): así no cambian de sitio mientras se edita.
 */
export function HistoryButtons({
  label,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  shortcuts,
  size,
  tooltipSide,
  className,
}: HistoryButtonsProps) {
  return (
    <Toolbar label={label} className={className}>
      <ToolbarButton>
        <IconButton
          icon={Undo2}
          size={size}
          aria-label="Deshacer"
          shortcut={shortcuts.undo}
          tooltipSide={tooltipSide}
          disabled={!canUndo}
          onClick={onUndo}
        />
      </ToolbarButton>
      <ToolbarButton>
        <IconButton
          icon={Redo2}
          size={size}
          aria-label="Rehacer"
          shortcut={shortcuts.redo}
          tooltipSide={tooltipSide}
          disabled={!canRedo}
          onClick={onRedo}
        />
      </ToolbarButton>
    </Toolbar>
  );
}
