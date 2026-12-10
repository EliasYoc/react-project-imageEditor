import { Bold, Droplets } from "lucide-react";
import { useDeferredValue, useState } from "react";
import { Button, IconButton } from "../../../../components/ui/Button";
import { Panel } from "../../../../components/ui/Panel";
import { Tooltip } from "../../../../components/ui/Tooltip";
import { getFont } from "../../../../editor/elements/fonts";
import { useMediaQuery } from "../../../../hooks/useMediaQuery";
import { editTextStyle } from "../../../../editor/stage/editTextStyle";
import TextEditingControls from "../../../../editor/stage/textEditor/TextEditingControls";
import { useEditorStore } from "../../../../editor/store/editorStore";
import { selectSelectedText } from "../../../../editor/store/selectors";
import { SHORTCUT_LABELS } from "../../../shortcuts";
import { ToolbarButton } from "../../../../components/ui/Toolbar";
import { TEXT_ALIGN_OPTIONS } from "../../constants/textAlign";
import { NARROW_TOOLBAR_QUERY } from "../../constants/textToolbar";
import {
  fontWeightLabel,
  isBold,
  toggledFontWeight,
} from "../../utils/fontWeight";
import { nextTextAlign } from "../../utils/textAlign";
import TextColorControl from "../TextColorControl/TextColorControl";
import TextPanel from "../TextPanel/TextPanel";
import styles from "./TextToolbar.module.css";

/**
 * Barra del modo Texto: fuente y estilo, grosor, alineación y color (o
 * degradado, ver `TextColorControl`) y «Fondo líquido» del texto seleccionado. Solo sale con un
 * texto seleccionado, como el slider de tamaño (`FooterToolbar` no la muestra
 * sin él). Un texto nuevo se agrega con «Texto» del selector de modo
 * (`ModeSwitcher`); duplicar y eliminar van en la barra de debajo del
 * elemento (`ElementActions`), y el menú "Más opciones", en la
 * cabecera (`InsertMenu`, de `features/images`). Grosor y alineación son
 * botones de icono que no abren nada: cada clic cambia el estilo (normal ↔
 * negrita; centrado → izquierda → derecha) y el icono muestra el actual.
 * «Fondo líquido» se queda marcado mientras está activo: la caja de fondo
 * del texto se funde con la de otro texto que también lo tenga al acercarse.
 *
 * Todo se puede cambiar mientras se escribe el texto sin terminar de editarlo
 * (`TextEditingControls`).
 */
const TextToolbar = () => {
  const currentText = useEditorStore(selectSelectedText);
  // Si el texto desaparece (p. ej. uno nuevo vacío, al apretar «Dibujar»), la
  // barra sigue un momento, hasta que `FooterToolbar` pone la otra: mientras
  // tanto muestra el último texto. Vacía, la transición entre las barras
  // partiría de una cápsula diminuta.
  const previousText = useDeferredValue(currentText);
  const selectedText = currentText ?? previousText;
  const editElement = useEditorStore((state) => state.editElement);
  const [isTextPanelOpen, setIsTextPanelOpen] = useState(false);
  const isNarrow = useMediaQuery(NARROW_TOOLBAR_QUERY);

  if (!selectedText) return null;

  const font = getFont(selectedText.fontId);
  const { fontWeight, align } = selectedText;
  const weightLabel = fontWeightLabel({ fontWeight });
  const alignment = TEXT_ALIGN_OPTIONS[align];
  const { background } = selectedText;
  const isGooey = background.isEnabled && background.isGooey;
  // Activarlo también activa la caja de fondo (sin ella no hay nada que
  // fundir); por eso pasa por `editTextStyle`, que no mueve el texto al
  // aparecer la caja. Quitarlo deja la caja.
  const toggleGooey = () =>
    editTextStyle(selectedText.id, {
      background: isGooey
        ? { ...background, isGooey: false }
        : { ...background, isEnabled: true, isGooey: true },
    });

  return (
    <>
      <TextEditingControls>
        <Tooltip label="Fuente y estilo">
          <ToolbarButton>
            <Button
              size="sm"
              className={isNarrow ? styles.fontButtonShort : styles.fontButton}
              style={{ fontFamily: font.family }}
              aria-haspopup="dialog"
              aria-label={`Fuente: ${font.label}`}
              onClick={() => setIsTextPanelOpen(true)}
            >
              {isNarrow ? "Aa" : font.label}
            </Button>
          </ToolbarButton>
        </Tooltip>
        <ToolbarButton>
          <IconButton
            icon={Bold}
            title="Grosor"
            shortcut={SHORTCUT_LABELS.bold}
            aria-label={`Grosor: ${weightLabel}`}
            // El trazo de la «B» dice el grosor actual (ver el CSS).
            data-weight={isBold({ fontWeight }) ? "bold" : "normal"}
            className={styles.weightButton}
            onClick={() =>
              editTextStyle(selectedText.id, {
                fontWeight: toggledFontWeight(selectedText),
              })
            }
          />
        </ToolbarButton>
        <ToolbarButton>
          <IconButton
            icon={alignment.icon}
            title="Alineación"
            aria-label={`Alineación: ${alignment.label}`}
            onClick={() =>
              editElement(selectedText.id, { align: nextTextAlign(align) })
            }
          />
        </ToolbarButton>
        <TextColorControl text={selectedText} />
        <ToolbarButton>
          <IconButton
            icon={Droplets}
            aria-label="Fondo líquido"
            aria-pressed={isGooey}
            onClick={toggleGooey}
          />
        </ToolbarButton>
        <Panel
          open={isTextPanelOpen}
          onOpenChange={setIsTextPanelOpen}
          title="Fuente y estilo"
        >
          <TextPanel text={selectedText} />
        </Panel>
      </TextEditingControls>
    </>
  );
};

export default TextToolbar;
