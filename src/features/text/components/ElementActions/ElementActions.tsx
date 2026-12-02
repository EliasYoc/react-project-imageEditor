import {
  CopyPlus,
  Trash2,
  TrianglesCenterlineDashedVertical,
} from "lucide-react";
import { IconButton } from "../../../../components/ui/Button";
import { Toolbar, ToolbarButton } from "../../../../components/ui/Toolbar";
import {
  duplicateSelectedElement,
  flipSelectedElement,
  removeSelectedElement,
} from "../../../../editor/stage/selectedElementActions";
import { SHORTCUT_LABELS } from "../../../shortcuts";
import styles from "./ElementActions.module.css";

/**
 * Acciones del elemento seleccionado (texto, imagen, GIF o sticker): voltear
 * en horizontal, duplicar y eliminar. Es la barra que flota debajo de su
 * marco de selección (la coloca `EditorStage`), con el mismo aspecto que la
 * barra inferior.
 */
const ElementActions = () => (
  <Toolbar label="Acciones del elemento" className={styles.toolbar}>
    <ToolbarButton>
      <IconButton
        // Un triángulo a cada lado de un eje vertical: el espejo de izquierda a
        // derecha (el alias `FlipHorizontal2` de lucide es el de arriba abajo).
        icon={TrianglesCenterlineDashedVertical}
        aria-label="Voltear"
        onClick={flipSelectedElement}
      />
    </ToolbarButton>
    <ToolbarButton>
      <IconButton
        icon={CopyPlus}
        aria-label="Duplicar"
        shortcut={SHORTCUT_LABELS.duplicateElement}
        onClick={duplicateSelectedElement}
      />
    </ToolbarButton>
    <ToolbarButton>
      <IconButton
        icon={Trash2}
        aria-label="Eliminar"
        shortcut={SHORTCUT_LABELS.deleteElement}
        onClick={removeSelectedElement}
      />
    </ToolbarButton>
  </Toolbar>
);

export default ElementActions;
