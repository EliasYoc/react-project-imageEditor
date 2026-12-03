import { useState } from "react";
import { ColorButton } from "../../../../components/ui/ColorButton";
import { ColorPicker } from "../../../../components/ui/ColorPicker";
import { ResponsivePopover } from "../../../../components/ui/ResponsivePopover";
import { ToolbarButton } from "../../../../components/ui/Toolbar";
import { textGradientCss } from "../../../../editor/elements/textGradient";
import { COLOR_PRESETS } from "../../../../editor/engine/fill/presets";
import type { TextElement } from "../../../../editor/model/types";
import { useEditorStore } from "../../../../editor/store/editorStore";
import TextGradientEditor from "../TextGradientEditor/TextGradientEditor";
import styles from "./TextColorControl.module.css";

const LABEL = "Color del texto";

/**
 * Botón «Color del texto» de la barra. Con «Degradado» activado en "Fuente y
 * estilo", el círculo muestra el degradado y abre su editor (el mismo de esa
 * sección, sin la casilla, que se queda allí); sin degradado, abre el
 * selector de color con transparencia y colores rápidos.
 *
 * Arrastrar en el selector, en las paradas o en el dial crea un solo paso del
 * historial (las mismas mergeKey que en "Fuente y estilo").
 */
const TextColorControl = ({ text }: { text: TextElement }) => {
  const editElement = useEditorStore((state) => state.editElement);
  const [isOpen, setIsOpen] = useState(false);
  const [isStopColorOpen, setIsStopColorOpen] = useState(false);
  const { gradient } = text;

  return (
    <ResponsivePopover
      label={LABEL}
      open={isOpen}
      onOpenChange={setIsOpen}
      trigger={
        <ToolbarButton>
          <ColorButton
            label={LABEL}
            color={text.color}
            gradientCss={gradient ? textGradientCss(gradient) : undefined}
          />
        </ToolbarButton>
      }
    >
      {gradient ? (
        <div className={styles.gradientEditor}>
          <TextGradientEditor
            gradient={gradient}
            onChange={(nextGradient, mergeKey) =>
              editElement(
                text.id,
                { gradient: nextGradient },
                mergeKey && `${mergeKey}:${text.id}`
              )
            }
            isColorOpen={isStopColorOpen}
            onToggleColor={() => setIsStopColorOpen(!isStopColorOpen)}
          />
        </div>
      ) : (
        <ColorPicker
          color={text.color}
          hasAlpha
          swatches={COLOR_PRESETS}
          onChange={(color) =>
            editElement(text.id, { color }, `color:${text.id}`)
          }
        />
      )}
    </ResponsivePopover>
  );
};

export default TextColorControl;
