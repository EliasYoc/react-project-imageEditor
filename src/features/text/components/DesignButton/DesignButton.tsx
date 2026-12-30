import { IconButton } from "../../../../components/ui/Button";
import { ToolbarButton } from "../../../../components/ui/Toolbar";
import {
  textDesignOf,
  textDesignPatch,
} from "../../../../editor/elements/textDesign";
import type { TextElement } from "../../../../editor/model/types";
import { editTextStyle } from "../../../../editor/stage/editTextStyle";
import { nextInList } from "../../../../lib/nextInList";
import {
  DESIGN_LABEL,
  TEXT_DESIGN_CYCLE,
  TEXT_DESIGN_OPTIONS,
} from "../../constants/textDesign";

/**
 * «Diseño» de la barra del texto: cada clic pasa al siguiente (solo texto →
 * con caja → con caja y los colores al revés) y el icono muestra el actual.
 * El color principal es el mismo en los tres.
 */
const DesignButton = ({ text }: { text: TextElement }) => {
  const design = textDesignOf(text);
  const { icon, label } = TEXT_DESIGN_OPTIONS[design];

  // La caja cambia el tamaño del texto: se hace sin mover su centro.
  const showNextDesign = () => {
    const nextDesign = nextInList(TEXT_DESIGN_CYCLE, design);
    editTextStyle(text.id, {
      ...textDesignPatch(text, nextDesign),
      barStyle: { design: nextDesign },
    });
  };

  return (
    <ToolbarButton>
      <IconButton
        icon={icon}
        title={DESIGN_LABEL}
        aria-label={`${DESIGN_LABEL}: ${label}`}
        onClick={showNextDesign}
      />
    </ToolbarButton>
  );
};

export default DesignButton;
