import { Bold } from "lucide-react";
import { useState } from "react";
import { Button, IconButton } from "../../../../components/ui/Button";
import { ColorControl } from "../../../../components/ui/ColorControl";
import { Panel } from "../../../../components/ui/Panel";
import { Tooltip } from "../../../../components/ui/Tooltip";
import { getFont } from "../../../../editor/elements/fonts";
import { COLOR_PRESETS } from "../../../../editor/engine/fill/presets";
import { DEFAULT_TEXT_STYLE } from "../../../../editor/model/factories";
import type { Rgba } from "../../../../editor/model/types";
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
import TextPanel from "../TextPanel/TextPanel";
import styles from "./TextToolbar.module.css";

/** Color que se ve en el botón cuando no hay texto seleccionado. */
const NO_COLOR: Rgba = { r: 0, g: 0, b: 0, a: 0 };

/**
 * Barra del modo Texto: fuente y estilo, grosor, alineación y color del texto
 * seleccionado. Un texto nuevo se agrega con «Texto» del selector de modo
 * (`ModeSwitcher`); duplicar y eliminar van en la barra de debajo del
 * elemento (`ElementActions`), y el menú "Más opciones", en la cabecera
 * (`InsertMenu`, de `features/images`). Grosor y alineación son botones de
 * icono que no abren nada: cada clic cambia el estilo (normal ↔ negrita;
 * centrado → izquierda → derecha) y el icono muestra el actual.
 *
 * Todo se puede cambiar mientras se escribe el texto sin terminar de editarlo
 * (`TextEditingControls`).
 */
const TextToolbar = () => {
  const selectedText = useEditorStore(selectSelectedText);
  const editElement = useEditorStore((state) => state.editElement);
  const [isTextPanelOpen, setIsTextPanelOpen] = useState(false);
  const isNarrow = useMediaQuery(NARROW_TOOLBAR_QUERY);

  const font = getFont(selectedText?.fontId ?? "normal");
  // Sin texto seleccionado, los botones (desactivados) muestran lo de un texto nuevo.
  const { fontWeight, align } = selectedText ?? DEFAULT_TEXT_STYLE;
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
              disabled={!selectedText}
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
            disabled={!selectedText}
            onClick={() =>
              selectedText &&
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
            disabled={!selectedText}
            onClick={() =>
              selectedText &&
              editElement(selectedText.id, { align: nextTextAlign(align) })
            }
          />
        </ToolbarButton>
        <ColorControl
          label="Color del texto"
          isToolbarItem
          color={selectedText?.color ?? NO_COLOR}
          disabled={!selectedText}
          hasAlpha
          swatches={COLOR_PRESETS}
          // Arrastrar en el selector crea un solo paso del historial.
          onChange={(color) =>
            selectedText &&
            editElement(selectedText.id, { color }, `color:${selectedText.id}`)
          }
        />
        <Panel
          open={isTextPanelOpen && selectedText !== null}
          onOpenChange={setIsTextPanelOpen}
          title="Fuente y estilo"
        >
          {selectedText && <TextPanel text={selectedText} />}
        </Panel>
      </TextEditingControls>
    </>
  );
};

export default TextToolbar;
