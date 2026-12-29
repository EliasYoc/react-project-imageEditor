import {
  CopyPlus,
  LayersArrowDown,
  LayersArrowUp,
  Trash2,
  TrianglesCenterlineDashedVertical,
} from "lucide-react";
import { useRef, type MouseEvent, type ReactNode, type RefObject } from "react";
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
import {
  isMusicCardElement,
  isNotificationElement,
  isPhotoFrameElement,
  isTimeDateElement,
  isWeatherElement,
} from "../../../../editor/model/types";
import { useEditorStore } from "../../../../editor/store/editorStore";
import {
  selectIsSelectedAtBack,
  selectIsSelectedAtFront,
  selectSelectedElement,
} from "../../../../editor/store/selectors";
import { SHORTCUT_LABELS } from "../../../shortcuts";
import BlurToggle from "../BlurToggle/BlurToggle";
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

export interface ElementActionsProps {
  /**
   * Botones de otras partes de la app que van al principio de la barra, como
   * «Estilo de la tarjeta» (cada uno decide si sale).
   */
  leading?: ReactNode;
}

/**
 * Acciones del elemento seleccionado (texto, imagen, GIF, sticker, la
 * tarjeta de la canción, una notificación, el clima, la hora, la fecha o una
 * foto con marco): voltear en horizontal, «Fondo líquido» y «Fondo
 * desenfocado» (solo en un texto), traerlo al frente o enviarlo atrás (cada botón solo sale si hace algo),
 * duplicar y eliminar. La tarjeta, las notificaciones, el clima, la hora, la
 * fecha y los marcos no se voltean (su texto saldría al revés). La tarjeta, las notificaciones y
 * el clima tampoco se duplican (la tarjeta y el clima son uno solo, y dos
 * notificaciones no pueden salir a la vez).
 * Es la barra que flota debajo de su marco de selección (la coloca
 * `EditorStage`), con el mismo aspecto que la barra inferior.
 */
const ElementActions = ({ leading }: ElementActionsProps) => {
  const isAtFront = useEditorStore(selectIsSelectedAtFront);
  const isAtBack = useEditorStore(selectIsSelectedAtBack);
  const canDuplicate = useEditorStore((state) => {
    const selected = selectSelectedElement(state);
    return (
      !isMusicCardElement(selected) &&
      !isNotificationElement(selected) &&
      !isWeatherElement(selected)
    );
  });
  const canFlip = useEditorStore((state) => {
    const selected = selectSelectedElement(state);
    return (
      canDuplicate &&
      !isTimeDateElement(selected) &&
      !isPhotoFrameElement(selected)
    );
  });
  const bringToFrontRef = useRef<HTMLButtonElement>(null);
  const sendToBackRef = useRef<HTMLButtonElement>(null);

  return (
    <Toolbar label="Acciones del elemento" className={styles.toolbar}>
      {leading}
      {canFlip && (
        <ToolbarButton>
          <IconButton
            size="sm"
            // Un triángulo a cada lado de un eje vertical: el espejo de
            // izquierda a derecha (el alias `FlipHorizontal2` de lucide es el
            // de arriba abajo).
            icon={TrianglesCenterlineDashedVertical}
            aria-label="Voltear"
            onClick={flipSelectedElement}
          />
        </ToolbarButton>
      )}
      <GooeyToggle />
      <BlurToggle />
      {!isAtFront && (
        <ToolbarButton>
          <IconButton
            size="sm"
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
            size="sm"
            ref={sendToBackRef}
            icon={LayersArrowDown}
            aria-label="Enviar atrás"
            onClick={(event) =>
              restack(event, sendSelectedElementToBack, bringToFrontRef)
            }
          />
        </ToolbarButton>
      )}
      {canDuplicate && (
        <ToolbarButton>
          <IconButton
            size="sm"
            icon={CopyPlus}
            aria-label="Duplicar"
            shortcut={SHORTCUT_LABELS.duplicateElement}
            onClick={duplicateSelectedElement}
          />
        </ToolbarButton>
      )}
      <ToolbarButton>
        <IconButton
          size="sm"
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
