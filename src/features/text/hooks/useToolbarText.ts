import { useDeferredValue } from "react";
import { useEditorStore } from "../../../editor/store/editorStore";
import { selectSelectedText } from "../../../editor/store/selectors";

/**
 * El texto que cambian la barra y la fila de fuentes: el seleccionado.
 *
 * Si desaparece (p. ej. uno nuevo vacío, al apretar «Dibujar»), la barra sigue
 * un momento, hasta que `FooterToolbar` pone la otra: mientras tanto es el
 * último texto. Vacía, la transición entre las barras partiría de una cápsula
 * diminuta.
 */
export const useToolbarText = () => {
  const currentText = useEditorStore(selectSelectedText);
  const previousText = useDeferredValue(currentText);
  return currentText ?? previousText;
};
