import { ColorControl } from "../../../../components/ui/ColorControl";
import { COLOR_PRESETS } from "../../../../editor/engine/fill/presets";
import type { Rgba, TextElement } from "../../../../editor/model/types";
import { editTextStyle } from "../../../../editor/stage/editTextStyle";
import { useEditorStore } from "../../../../editor/store/editorStore";
import { MIN_BOX_ALPHA } from "../../constants/textBackground";

const LABEL = "Color de la caja";

/**
 * Botón «Color de la caja» de la barra del texto, un cuadrado redondeado,
 * con colores rápidos: el único sitio donde se elige el color de la caja de
 * fondo. El texto pasa solo a blanco o negro según la caja (ver
 * `editElement` en el store).
 *
 * Sale aunque el texto no tenga caja: elegir un color la activa.
 * Arrastrar en el selector crea un solo paso del historial (con una
 * mergeKey).
 */
const TextBoxColorControl = ({ text }: { text: TextElement }) => {
  const editElement = useEditorStore((state) => state.editElement);
  const { id, background } = text;

  const changeBoxColor = (color: Rgba) => {
    const mergeKey = `backgroundColor:${id}`;
    if (background.isEnabled) {
      editElement(id, { background: { ...background, color } }, mergeKey);
      return;
    }
    // Activar la caja cambia el tamaño de la del texto: `editTextStyle` lo
    // hace sin mover su centro, como el interruptor de «Caja de fondo».
    editTextStyle(
      id,
      { background: { ...background, color, isEnabled: true } },
      mergeKey
    );
  };

  return (
    <ColorControl
      label={LABEL}
      isToolbarItem
      size="sm"
      // Cuadrado: se distingue del círculo del degradado, que puede ir al lado.
      shape="roundedSquare"
      color={background.color}
      hasAlpha
      minAlpha={MIN_BOX_ALPHA}
      swatches={COLOR_PRESETS}
      onChange={changeBoxColor}
    />
  );
};

export default TextBoxColorControl;
