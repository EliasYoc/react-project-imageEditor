import {
  Bold,
  CircleQuestionMark,
  EllipsisVertical,
  ImagePlus,
  Type,
} from "lucide-react";
import { useState } from "react";
import { Button, IconButton } from "../../../../components/ui/Button";
import { ColorControl } from "../../../../components/ui/ColorControl";
import { Menu, type MenuItem } from "../../../../components/ui/Menu";
import { Panel } from "../../../../components/ui/Panel";
import { Tooltip } from "../../../../components/ui/Tooltip";
import { getFont } from "../../../../editor/elements/fonts";
import { COLOR_PRESETS } from "../../../../editor/engine/fill/presets";
import {
  DEFAULT_TEXT_STYLE,
  defaultFontSize,
} from "../../../../editor/model/factories";
import type { Rgba } from "../../../../editor/model/types";
import { useMediaQuery } from "../../../../hooks/useMediaQuery";
import { editTextStyle } from "../../../../editor/stage/editTextStyle";
import TextEditingControls from "../../../../editor/stage/textEditor/TextEditingControls";
import { documentPointAtViewCenter } from "../../../../editor/stage/viewStore";
import {
  editorStore,
  useEditorStore,
} from "../../../../editor/store/editorStore";
import { selectSelectedText } from "../../../../editor/store/selectors";
import { InsertHelpDialog, useInsertImage } from "../../../images";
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
 * Crea un texto y abre el editor para escribirlo. La posición de partida es
 * el centro de lo que se ve, pero no cuenta: al terminar de escribir, el texto
 * se queda donde estaba el editor (ver `newTextPosition`).
 */
const addTextAtViewCenter = () => {
  const { addText, startTextEditing, canvasSize } = editorStore.getState();
  const id = addText(documentPointAtViewCenter(), defaultFontSize(canvasSize));
  startTextEditing(id);
};

/**
 * Barra del modo Texto: añadir texto, fuente y estilo, grosor, alineación,
 * color y el menú "Más opciones" (qué se puede insertar e insertar un
 * archivo). Todo se aplica al texto seleccionado; duplicar y eliminar van en
 * la barra de debajo del elemento (`ElementActions`). Grosor y alineación son
 * botones de icono que no abren nada: cada clic cambia el estilo (normal ↔
 * negrita; centrado → izquierda → derecha) y el icono muestra el actual.
 *
 * El estilo (fuente, grosor, alineación, color y su panel) se puede cambiar
 * mientras se escribe el texto sin terminar de editarlo
 * (`TextEditingControls`). Agregar texto y "Más opciones" sí lo terminan:
 * crean otra cosa.
 */
const TextToolbar = () => {
  const selectedText = useEditorStore(selectSelectedText);
  const editElement = useEditorStore((state) => state.editElement);
  const [isTextPanelOpen, setIsTextPanelOpen] = useState(false);
  const [isInsertHelpOpen, setIsInsertHelpOpen] = useState(false);
  const isNarrow = useMediaQuery(NARROW_TOOLBAR_QUERY);

  const { pickImage, fileInput } = useInsertImage();

  const font = getFont(selectedText?.fontId ?? "normal");
  // Sin texto seleccionado, los botones (desactivados) muestran lo de un texto nuevo.
  const { fontWeight, align } = selectedText ?? DEFAULT_TEXT_STYLE;
  const weightLabel = fontWeightLabel({ fontWeight });
  const alignment = TEXT_ALIGN_OPTIONS[align];

  const moreOptions: MenuItem[] = [
    {
      label: "¿Qué puedo insertar?",
      icon: CircleQuestionMark,
      onSelect: () => setIsInsertHelpOpen(true),
      hasSeparatorAfter: true,
    },
    {
      label: "Insertar archivo",
      icon: ImagePlus,
      onSelect: pickImage,
    },
  ];

  return (
    <>
      <ToolbarButton>
        <IconButton
          icon={Type}
          aria-label="Agregar texto"
          onClick={addTextAtViewCenter}
        />
      </ToolbarButton>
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
      <Menu
        side="top"
        trigger={
          <ToolbarButton>
            <IconButton icon={EllipsisVertical} aria-label="Más opciones" />
          </ToolbarButton>
        }
        items={moreOptions}
      />
      {fileInput}
      <InsertHelpDialog
        open={isInsertHelpOpen}
        onOpenChange={setIsInsertHelpOpen}
      />
    </>
  );
};

export default TextToolbar;
