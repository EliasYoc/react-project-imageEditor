import { useState } from "react";
import { ColorButton } from "../../../../components/ui/ColorButton";
import { ResponsivePopover } from "../../../../components/ui/ResponsivePopover";
import { ToolbarButton } from "../../../../components/ui/Toolbar";
import { textGradientCss } from "../../../../editor/elements/textGradient";
import type { Gradient, TextElement } from "../../../../editor/model/types";
import { useEditorStore } from "../../../../editor/store/editorStore";
import TextGradientEditor from "../TextGradientEditor/TextGradientEditor";
import styles from "./TextGradientControl.module.css";

const LABEL = "Color del texto";

/**
 * Botón «Color del texto» de la barra, solo con «Degradado» activado en
 * "Fuente y estilo": el círculo muestra el degradado y abre su editor (el
 * mismo de esa sección, sin la casilla, que se queda allí). Sin degradado no
 * sale: el color sólido se elige en «Fuente y estilo» («Color propio») o es
 * blanco o negro según la caja de fondo.
 *
 * Arrastrar en las paradas o en el dial crea un solo paso del historial (las
 * mismas mergeKey que en "Fuente y estilo").
 */
const TextGradientControl = ({
  text,
  gradient,
}: {
  text: TextElement;
  gradient: Gradient;
}) => {
  const editElement = useEditorStore((state) => state.editElement);
  const [isOpen, setIsOpen] = useState(false);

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
            gradientCss={textGradientCss(gradient)}
          />
        </ToolbarButton>
      }
    >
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
        />
      </div>
    </ResponsivePopover>
  );
};

export default TextGradientControl;
