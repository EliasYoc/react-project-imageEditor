import type { ReactNode } from "react";
import styles from "./TextEditingControls.module.css";
import {
  keepTextEditorFocus,
  markTextEditingControlsEvent,
} from "./textEditingControlsEvents";

/**
 * Agrupa los controles que cambian el texto mientras se escribe (el estilo
 * de la barra de Texto, el slider de tamaño): usarlos no termina la edición
 * (ver `TextEditor`). No ocupa sitio: sus hijos se colocan como si no
 * estuviera.
 */
const TextEditingControls = ({ children }: { children: ReactNode }) => (
  <div
    className={styles.controls}
    onPointerDownCapture={markTextEditingControlsEvent}
    onFocusCapture={markTextEditingControlsEvent}
    onMouseDown={keepTextEditorFocus}
  >
    {children}
  </div>
);

export default TextEditingControls;
