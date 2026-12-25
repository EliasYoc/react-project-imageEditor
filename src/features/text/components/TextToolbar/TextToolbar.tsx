import { Bold } from "lucide-react";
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
import {
  STROKE_TOGGLE_LABEL,
  TextStrokeIcon,
} from "../../constants/textStroke";
import {
  ADD_TEXT_LABEL,
  AddTextIcon,
  NARROW_TOOLBAR_QUERY,
} from "../../constants/textToolbar";
import { useAddTextButton } from "../../hooks/useAddTextButton";
import {
  fontWeightLabel,
  isBold,
  toggledFontWeight,
} from "../../utils/fontWeight";
import { nextTextAlign } from "../../utils/textAlign";
import TextBoxColorControl from "../TextBoxColorControl/TextBoxColorControl";
import TextGradientControl from "../TextGradientControl/TextGradientControl";
import TextPanel from "../TextPanel/TextPanel";
import styles from "./TextToolbar.module.css";

/**
 * Barra del modo Texto: fuente y estilo, grosor, alineación, contorno y color
 * de la caja de fondo (`TextBoxColorControl`) del texto seleccionado y, si tiene
 * degradado, su círculo (`TextGradientControl`).
 * Solo sale con un texto seleccionado, como el slider de tamaño
 * (`FooterToolbar` no la muestra sin él). El color sólido del texto no se
 * elige aquí: es blanco o negro según su caja de fondo (ver `editElement` en
 * el store), salvo con «Color propio» en «Fuente y estilo». Un texto nuevo
 * se agrega con «Agregar texto», al final, o con «Texto» del selector de modo
 * (`ModeSwitcher`); «Fondo líquido», duplicar y eliminar van en la barra de
 * debajo del elemento (`ElementActions`), y el menú "Insertar", en la
 * cabecera (`InsertMenu`, de `features/images`). Grosor y alineación son
 * botones de icono que no abren nada: cada clic cambia el estilo (normal ↔
 * negrita; centrado → izquierda → derecha) y el icono muestra el actual.
 * «Contorno» es un interruptor (`aria-pressed`): lo pone o lo quita con el
 * color y el grosor que tenga en «Fuente y estilo».
 *
 * Todo se puede cambiar mientras se escribe el texto sin terminar de editarlo
 * (`TextEditingControls`). «Agregar texto» queda fuera de esos controles:
 * mientras se escribe, pulsarlo termina la edición, como en la cabecera.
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
  const addTextButton = useAddTextButton();

  if (!selectedText) return null;

  const font = getFont(selectedText.fontId);
  const { fontWeight, align, stroke } = selectedText;
  const weightLabel = fontWeightLabel({ fontWeight });
  const alignment = TEXT_ALIGN_OPTIONS[align];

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
        <div
          role="group"
          aria-label="Estilo del texto"
          className={styles.styleGroup}
        >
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
          <ToolbarButton>
            <IconButton
              icon={TextStrokeIcon}
              aria-label={STROKE_TOGGLE_LABEL}
              aria-pressed={stroke.isEnabled}
              className={styles.toggleButton}
              onClick={() =>
                editElement(selectedText.id, {
                  stroke: { ...stroke, isEnabled: !stroke.isEnabled },
                })
              }
            />
          </ToolbarButton>
        </div>
        <TextBoxColorControl text={selectedText} />
        {selectedText.gradient && (
          <TextGradientControl
            text={selectedText}
            gradient={selectedText.gradient}
          />
        )}
        <Panel
          open={isTextPanelOpen}
          onOpenChange={setIsTextPanelOpen}
          title="Fuente y estilo"
        >
          <TextPanel text={selectedText} />
        </Panel>
      </TextEditingControls>
      <ToolbarButton>
        <IconButton
          icon={AddTextIcon}
          aria-label={ADD_TEXT_LABEL}
          onPointerDown={addTextButton.onPointerDown}
          onClick={addTextButton.onClick}
        />
      </ToolbarButton>
    </>
  );
};

export default TextToolbar;
