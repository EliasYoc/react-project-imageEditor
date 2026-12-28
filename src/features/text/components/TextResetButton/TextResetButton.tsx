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
 * «Restablecer» de «Fuente y estilo»: quita lo que se cambió en el panel, en un
 * solo paso del historial y sin que el centro del texto se mueva. Lo elegido en
 * la barra no cuenta: ni lo activa ni se pierde (ver `startingTextStyle`).
 */
const TextResetButton = ({ text, onReset }: TextResetButtonProps) => (
  <ResetButton
    confirmTitle="¿Restablecer los ajustes del panel?"
    confirmDescription="Perderás los que hiciste aquí, pero podrás recuperarlos con Deshacer. Lo que elegiste en la barra no cambia."
    onReset={() => {
      editTextStyle(text.id, startingTextStyle(text));
      onReset();
    }}
    disabled={hasStartingStyle(text)}
  />
);

export default TextResetButton;
