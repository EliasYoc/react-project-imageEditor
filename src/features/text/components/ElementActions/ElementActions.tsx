import {
  CopyPlus,
  LayersArrowDown,
  LayersArrowUp,
  Trash2,
  TrianglesCenterlineDashedVertical,
} from "lucide-react";
import { useRef, type MouseEvent, type RefObject } from "react";
import { flushSync } from "react-dom";
import { IconButton } from "../../../../components/ui/Button";
import { Toolbar, ToolbarButton } from "../../../../components/ui/Toolbar";
import {
  bringSelectedElementToFront,
  duplicateSelectedElement,
  flipSelectedElement,
  removeSelectedElement,
  sendSelectedElementToBack,
} from "../../../../editor/stage/selectedElementActions";
import { useEditorStore } from "../../../../editor/store/editorStore";
import {
  selectIsSelectedAtBack,
  selectIsSelectedAtFront,
} from "../../../../editor/store/selectors";
import { SHORTCUT_LABELS } from "../../../shortcuts";
import GooeyToggle from "../GooeyToggle/GooeyToggle";
import styles from "./ElementActions.module.css";

/**
 * Cambia el orden del elemento. El botón pulsado desaparece (ya no haría
 * nada): si se pulsó con el teclado, el foco pasa al botón contrario, que
 * aparece en ese momento, en vez de perderse.
 */
const restack = (
  event: MouseEvent<HTMLButtonElement>,
  move: () => void,
  counterpart: RefObject<HTMLButtonElement | null>
) => {
  // Un clic hecho con Enter o Espacio no tiene clics de ratón (`detail`).
  const isFromKeyboard = event.detail === 0;
  // Se pinta ya, para que el botón contrario exista al darle el foco.
  flushSync(move);
  if (isFromKeyboard) counterpart.current?.focus();
};

/**
 * Acciones del elemento seleccionado (texto, imagen, GIF o sticker): voltear
 * en horizontal, «Fondo líquido» (solo en un texto), traerlo al frente o
 * enviarlo atrás (cada botón solo sale si hace algo), duplicar y eliminar. Es la barra que flota debajo de su marco
 * de selección (la coloca `EditorStage`), con el mismo aspecto que la barra
 * inferior.
 */
const ElementActions = () => {
  const isAtFront = useEditorStore(selectIsSelectedAtFront);
  const isAtBack = useEditorStore(selectIsSelectedAtBack);
  const bringToFrontRef = useRef<HTMLButtonElement>(null);
  const sendToBackRef = useRef<HTMLButtonElement>(null);

  return (
    <Toolbar label="Acciones del elemento" className={styles.toolbar}>
      <ToolbarButton>
        <IconButton
          // Un triángulo a cada lado de un eje vertical: el espejo de izquierda
          // a derecha (el alias `FlipHorizontal2` de lucide es el de arriba
          // abajo).
          icon={TrianglesCenterlineDashedVertical}
          aria-label="Voltear"
          onClick={flipSelectedElement}
        />
      </ToolbarButton>
      <GooeyToggle />
      {!isAtFront && (
        <ToolbarButton>
          <IconButton
            ref={bringToFrontRef}
            icon={LayersArrowUp}
            aria-label="Traer al frente"
            onClick={(event) =>
              restack(event, bringSelectedElementToFront, sendToBackRef)
            }
          />
        </ToolbarButton>
      )}
      {!isAtBack && (
        <ToolbarButton>
          <IconButton
            ref={sendToBackRef}
            icon={LayersArrowDown}
            aria-label="Enviar atrás"
            onClick={(event) =>
              restack(event, sendSelectedElementToBack, bringToFrontRef)
            }
          />
        </ToolbarButton>
      )}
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
};

export default ElementActions;
