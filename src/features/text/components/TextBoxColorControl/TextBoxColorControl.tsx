import { Checkbox } from "../../../../components/ui/Checkbox";
import { ColorControl } from "../../../../components/ui/ColorControl";
import type { Rgba, TextElement } from "../../../../editor/model/types";
import { editTextStyle } from "../../../../editor/stage/editTextStyle";
import { useEditorStore } from "../../../../editor/store/editorStore";
import {
  BOX_COLOR_LABEL,
  BOX_TOGGLE_LABEL,
} from "../../constants/textBackground";
import { boxColorPickerProps, withPaintedBoxColor } from "../../utils/boxColor";

/**
 * Botón «Color de la caja» de la barra del texto, un cuadrado redondeado,
 * con colores rápidos (también se elige en «Fuente y estilo» → «Caja de
 * fondo», con los mismos). El texto pasa solo a blanco o negro según la caja (ver `editElement`
 * en el store), salvo con «Color propio» en «Fuente y estilo».
 *
 * Debajo del selector, la casilla «Caja de fondo» la pone o la quita. El
 * botón sale aunque el texto no tenga caja: elegir un color también la activa.
 * Arrastrar en el selector crea un solo paso del historial (con una
 * mergeKey).
 */
const TextBoxColorControl = ({ text }: { text: TextElement }) => {
  const editElement = useEditorStore((state) => state.editElement);
  const { id, background } = text;

  const changeBoxColor = (color: Rgba) => {
    const mergeKey = `backgroundColor:${id}`;
    const next = {
      ...withPaintedBoxColor(background, color),
      isEnabled: true,
    };
    const barStyle = {
      hasBox: true,
      boxColor: next.color,
      blurredOpacity: next.blurredOpacity,
    };
    if (background.isEnabled) {
      editElement(id, { background: next, barStyle }, mergeKey);
      return;
    }
    // Activar la caja cambia el tamaño de la del texto: `editTextStyle` lo
    // hace sin mover su centro.
    editTextStyle(id, { background: next, barStyle }, mergeKey);
  };

  // Un paso del historial por cada clic, sin mover el centro del texto.
  const toggleBox = (isEnabled: boolean) =>
    editTextStyle(id, {
      background: { ...background, isEnabled },
      barStyle: { hasBox: isEnabled },
    });

  return (
    <ColorControl
      label={BOX_COLOR_LABEL}
      isToolbarItem
      size="sm"
      // Cuadrado, como la caja: no parece el color de las letras.
      shape="roundedSquare"
      hasAlpha
      {...boxColorPickerProps(background)}
      onChange={changeBoxColor}
      footer={
        <Checkbox
          label={BOX_TOGGLE_LABEL}
          isChecked={background.isEnabled}
          onChange={toggleBox}
        />
      }
    />
  );
};

export default TextBoxColorControl;
