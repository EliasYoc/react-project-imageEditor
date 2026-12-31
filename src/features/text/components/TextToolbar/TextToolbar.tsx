import { Bold, Settings } from "lucide-react";
import { useState } from "react";
import { IconButton } from "../../../../components/ui/Button";
import { Panel } from "../../../../components/ui/Panel";
import { editTextStyle } from "../../../../editor/stage/editTextStyle";
import TextEditingControls from "../../../../editor/stage/textEditor/TextEditingControls";
import { useEditorStore } from "../../../../editor/store/editorStore";
import { SHORTCUT_LABELS } from "../../../shortcuts";
import { ToolbarButton } from "../../../../components/ui/Toolbar";
import { TEXT_ALIGN_OPTIONS } from "../../constants/textAlign";
import {
  STROKE_TOGGLE_LABEL,
  TextStrokeIcon,
} from "../../constants/textStroke";
import {
  SHADOW_TOGGLE_LABEL,
  TextShadowIcon,
} from "../../constants/textShadow";
import { TEXT_PANEL_LABEL } from "../../constants/textToolbar";
import { useToolbarText } from "../../hooks/useToolbarText";
import {
  fontWeightLabel,
  isBold,
  toggledFontWeight,
} from "../../utils/fontWeight";
import { nextTextAlign } from "../../utils/textAlign";
import AnimationButton from "../AnimationButton/AnimationButton";
import DesignButton from "../DesignButton/DesignButton";
import FilterButton from "../FilterButton/FilterButton";
import FontButton from "../FontButton/FontButton";
import MainColorButton from "../MainColorButton/MainColorButton";
import TextPanel from "../TextPanel/TextPanel";
import TextResetButton from "../TextResetButton/TextResetButton";
import styles from "./TextToolbar.module.css";

/**
 * Barra del modo Texto: «Fuente», que abre y cierra la fila de fuentes
 * (`FontRow`); «Diseño» (`DesignButton`); «Color principal», con la fila de
 * colores (`MainColorRow`); «Filtros» y «Animación», con las suyas (`FilterRow`
 * y `AnimationRow`); grosor, alineación, contorno y sombra del texto
 * seleccionado; y, al final, el engranaje que abre «Fuente y estilo», donde está
 * lo demás (también el degradado y los colores a mano). Filtros y Animación van
 * antes que el grosor para que en el móvil se vean sin deslizar la barra.
 * Solo sale con un texto seleccionado, como el slider de tamaño
 * (`FooterToolbar` no la muestra sin él). Un texto nuevo se agrega con el botón redondo de al lado (`AddTextButton`) o con «Texto»
 * del selector de modo (`ModeSwitcher`); «Fondo líquido», duplicar y eliminar
 * van en la barra de debajo del elemento (`ElementActions`), y el menú
 * "Insertar", en la cabecera (`InsertMenu`, de `features/images`). Grosor y
 * alineación son botones de icono que no abren nada: cada clic cambia el
 * estilo (normal ↔ negrita; centrado → izquierda → derecha) y el icono muestra
 * el actual.
 * «Contorno» y «Sombra» son interruptores (`aria-pressed`): los ponen o los
 * quitan con el color y las medidas que tengan en «Fuente y estilo».
 *
 * Todo se puede cambiar mientras se escribe el texto sin terminar de editarlo
 * (`TextEditingControls`).
 */
const TextToolbar = () => {
  const selectedText = useToolbarText();
  const editElement = useEditorStore((state) => state.editElement);
  const [isTextPanelOpen, setIsTextPanelOpen] = useState(false);
  // El panel recuerda los últimos colores elegidos. Al restablecer se vuelve a
  // montar (`key`): así los olvida y la lista de fuentes vuelve a la elegida.
  const [resetCount, setResetCount] = useState(0);

  if (!selectedText) return null;

  const { fontWeight, align, stroke, shadow } = selectedText;
  const weightLabel = fontWeightLabel({ fontWeight });
  const alignment = TEXT_ALIGN_OPTIONS[align];

  return (
    <TextEditingControls>
      <FontButton fontId={selectedText.fontId} />
      <DesignButton text={selectedText} />
      <MainColorButton text={selectedText} />
      <FilterButton filter={selectedText.filter} />
      <AnimationButton text={selectedText} />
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
                barStyle: { hasStroke: !stroke.isEnabled },
              })
            }
          />
        </ToolbarButton>
        <ToolbarButton>
          <IconButton
            icon={TextShadowIcon}
            aria-label={SHADOW_TOGGLE_LABEL}
            aria-pressed={shadow.isEnabled}
            className={styles.toggleButton}
            onClick={() =>
              editElement(selectedText.id, {
                shadow: { ...shadow, isEnabled: !shadow.isEnabled },
                barStyle: { hasShadow: !shadow.isEnabled },
              })
            }
          />
        </ToolbarButton>
      </div>
      <ToolbarButton>
        <IconButton
          icon={Settings}
          aria-label={TEXT_PANEL_LABEL}
          aria-haspopup="dialog"
          onClick={() => setIsTextPanelOpen(true)}
        />
      </ToolbarButton>
      <Panel
        open={isTextPanelOpen}
        onOpenChange={setIsTextPanelOpen}
        title={TEXT_PANEL_LABEL}
        headerAction={
          <TextResetButton
            text={selectedText}
            onReset={() => setResetCount(resetCount + 1)}
          />
        }
      >
        <TextPanel key={resetCount} text={selectedText} />
      </Panel>
    </TextEditingControls>
  );
};

export default TextToolbar;
