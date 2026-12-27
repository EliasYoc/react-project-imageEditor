import { ResetButton } from "../../../../components/ui/ResetButton";
import type { TextElement } from "../../../../editor/model/types";
import { editTextStyle } from "../../../../editor/stage/editTextStyle";
import {
  hasStartingStyle,
  startingTextStyle,
} from "../../utils/startingTextStyle";

export interface TextResetButtonProps {
  text: TextElement;
  /** Después de restablecer (el panel olvida los últimos colores elegidos). */
  onReset: () => void;
}

/**
 * «Restablecer» de «Fuente y estilo»: deja la fuente y los ajustes del panel
 * como en un texto nuevo, en un solo paso del historial y sin que el centro
 * del texto se mueva.
 */
const TextResetButton = ({ text, onReset }: TextResetButtonProps) => (
  <ResetButton
    confirmTitle="¿Restablecer la fuente y el estilo?"
    confirmDescription="Volverán a como empiezan y perderás los ajustes que hiciste. Podrás recuperarlos con Deshacer."
    onReset={() => {
      editTextStyle(text.id, startingTextStyle(text));
      onReset();
    }}
    disabled={hasStartingStyle(text)}
  />
);

export default TextResetButton;
