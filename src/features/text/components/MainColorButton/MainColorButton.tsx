import { ColorButton } from "../../../../components/ui/ColorButton";
import { ToolbarButton } from "../../../../components/ui/Toolbar";
import { mainTextColor } from "../../../../editor/elements/textDesign";
import type { TextElement } from "../../../../editor/model/types";
import { MAIN_COLOR_LABEL } from "../../constants/textDesign";
import { useTextRowStore } from "../../stores/textRowStore";
import styles from "./MainColorButton.module.css";

/**
 * «Color principal»: muestra el de las letras o el de la caja, según el diseño
 * (ver `textDesign.ts`), y abre y cierra la fila de colores (`MainColorRow`),
 * encima de la barra.
 */
const MainColorButton = ({ text }: { text: TextElement }) => {
  const isRowOpen = useTextRowStore((state) => state.openRow === "mainColor");
  const toggleRow = useTextRowStore((state) => state.toggle);

  return (
    <ToolbarButton>
      <ColorButton
        label={MAIN_COLOR_LABEL}
        size="sm"
        shape="roundedSquare"
        color={mainTextColor(text)}
        aria-expanded={isRowOpen}
        className={styles.button}
        onClick={() => toggleRow("mainColor")}
      />
    </ToolbarButton>
  );
};

export default MainColorButton;
