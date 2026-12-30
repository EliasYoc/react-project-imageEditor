import { ColorControl } from "../../../../components/ui/ColorControl";
import {
  mainColorPatch,
  mainTextColor,
} from "../../../../editor/elements/textDesign";
import { COLOR_PRESETS } from "../../../../editor/engine/fill/presets";
import type { Rgba, TextElement } from "../../../../editor/model/types";
import { useEditorStore } from "../../../../editor/store/editorStore";
import { MAIN_COLOR_LABEL } from "../../constants/textDesign";

/**
 * «Color principal» de la barra del texto: el de las letras o el de la caja,
 * según el diseño (ver `textDesign.ts`). El otro sale solo.
 *
 * No lleva transparencia: la de la caja está en «Fuente y estilo». Arrastrar en
 * el selector crea un solo paso del historial (con una mergeKey).
 */
const MainColorControl = ({ text }: { text: TextElement }) => {
  const editElement = useEditorStore((state) => state.editElement);

  const changeMainColor = (mainColor: Rgba) =>
    editElement(
      text.id,
      { ...mainColorPatch(text, mainColor), barStyle: { mainColor } },
      `mainColor:${text.id}`
    );

  return (
    <ColorControl
      label={MAIN_COLOR_LABEL}
      isToolbarItem
      size="sm"
      shape="roundedSquare"
      color={mainTextColor(text)}
      swatches={COLOR_PRESETS}
      onChange={changeMainColor}
    />
  );
};

export default MainColorControl;
