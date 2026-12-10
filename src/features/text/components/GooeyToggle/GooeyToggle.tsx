import { Droplets } from "lucide-react";
import { IconButton } from "../../../../components/ui/Button";
import { ToolbarButton } from "../../../../components/ui/Toolbar";
import { isGooeyText } from "../../../../editor/model/types";
import { editTextStyle } from "../../../../editor/stage/editTextStyle";
import { useEditorStore } from "../../../../editor/store/editorStore";
import { selectSelectedText } from "../../../../editor/store/selectors";
import styles from "./GooeyToggle.module.css";

/**
 * «Fondo líquido» del texto seleccionado (sin un texto seleccionado no sale):
 * su caja de fondo se funde con la de otro texto que también lo tenga al
 * acercarse. Mientras está activo se ve como la opción elegida de un
 * Segmented.
 */
const GooeyToggle = () => {
  const text = useEditorStore(selectSelectedText);
  if (!text) return null;

  const isGooey = isGooeyText(text);
  const { background } = text;
  // Activarlo también activa la caja de fondo (sin ella no hay nada que
  // fundir); por eso pasa por `editTextStyle`, que no mueve el texto al
  // aparecer la caja. Quitarlo deja la caja.
  const toggleGooey = () =>
    editTextStyle(text.id, {
      background: isGooey
        ? { ...background, isGooey: false }
        : { ...background, isEnabled: true, isGooey: true },
    });

  return (
    <ToolbarButton>
      <IconButton
        icon={Droplets}
        aria-label="Fondo líquido"
        aria-pressed={isGooey}
        className={styles.toggle}
        onClick={toggleGooey}
      />
    </ToolbarButton>
  );
};

export default GooeyToggle;
