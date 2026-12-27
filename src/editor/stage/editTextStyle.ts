import { ensureFont, isFontReady } from "../elements/fontLoader";
import { editedTextPosition } from "../elements/textEditorBox";
import type { TextNodeInput } from "../elements/nodeConfig";
import { maxTextWidth } from "../elements/textWidth";
import {
  isTextElement,
  type Size,
  type TextElement,
  type TextStyle,
} from "../model/types";
import { editorStore } from "../store/editorStore";
import { selectElements } from "../store/selectors";

/** Mide la caja de un texto con su estilo (ver `measureTextBox`). */
export type TextBoxMeasurer = (
  element: TextNodeInput,
  maxWidth: number
) => Size;

let measureTextBox: TextBoxMeasurer | null = null;

/**
 * El editor dice aquí cómo medir un texto. Medirlo necesita Konva, que no va
 * en el inicio, y `editTextStyle` lo llaman también los atajos de teclado, que
 * sí: por eso no lo importa, se lo da el editor al cargarse (ver EditorShell).
 */
export const setTextBoxMeasurer = (measurer: TextBoxMeasurer | null) => {
  measureTextBox = measurer;
};

/**
 * Los ajustes del estilo que cambian lo que mide la caja del texto. El
 * interlineado también la cambia, pero no pasa por aquí (se decidió dejarlo
 * como está); de la caja de fondo, solo su margen y activarla o quitarla
 * (el color y las esquinas no cambian el tamaño).
 */
export type TextSizeStylePatch = Partial<
  Pick<
    TextStyle,
    "fontId" | "fontWeight" | "fontSize" | "letterSpacing" | "background"
  >
>;

const findText = (id: string): TextElement | undefined => {
  const element = selectElements(editorStore.getState()).find(
    (entry) => entry.id === id
  );
  return isTextElement(element) ? element : undefined;
};

/** Aplica el cambio y mueve la esquina para que el centro del texto no se mueva. */
const applyKeepingCenter = (
  id: string,
  patch: TextSizeStylePatch,
  mergeKey: string | undefined
) => {
  // Se vuelve a leer: mientras se descargaba la fuente el texto pudo cambiar
  // o eliminarse.
  const text = findText(id);
  if (!text) return;
  if (!measureTextBox) {
    throw new Error("Falta decir cómo medir un texto (setTextBoxMeasurer).");
  }
  const { editElement, canvasSize } = editorStore.getState();
  const maxWidth = maxTextWidth(canvasSize);
  const position = editedTextPosition(
    text,
    measureTextBox(text, maxWidth),
    measureTextBox({ ...text, ...patch }, maxWidth)
  );
  // La posición va en el mismo cambio que el estilo: un solo paso del historial.
  editElement(id, { ...patch, ...position }, mergeKey);
};

/**
 * Cambia la fuente, el grosor, el tamaño de letra, el interletrado o el margen
 * de la caja de fondo de un texto sin que su centro se mueva: su caja crece o
 * encoge hacia los dos lados en lugar de hacerlo solo hacia la derecha y hacia
 * abajo (ver `editedTextPosition`).
 *
 * Si la fuente nueva aún no está cargada, espera a que lo esté: medir antes
 * daría el tamaño de la fuente de reserva. Si ya lo está (lo normal, y siempre
 * al mover el slider de tamaño), se aplica en el mismo instante.
 */
export const editTextStyle = (
  id: string,
  patch: TextSizeStylePatch,
  mergeKey?: string
) => {
  const text = findText(id);
  if (!text) return;
  const { fontId, fontWeight } = { ...text, ...patch };
  if (isFontReady(fontId, fontWeight)) {
    applyKeepingCenter(id, patch, mergeKey);
  } else {
    void ensureFont(fontId, fontWeight).then(() =>
      applyKeepingCenter(id, patch, mergeKey)
    );
  }
};
