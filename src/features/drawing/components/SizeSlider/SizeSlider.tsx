import { VerticalSlider } from "../../../../components/ui/VerticalSlider";
import {
  BRUSH_SIZE_RANGE,
  textSizeRange,
} from "../../../../editor/model/factories";
import { editTextStyle } from "../../../../editor/stage/editTextStyle";
import TextEditingControls from "../../../../editor/stage/textEditor/TextEditingControls";
import { useEditorStore } from "../../../../editor/store/editorStore";
import {
  selectCurrentBrush,
  selectSelectedText,
} from "../../../../editor/store/selectors";
import {
  SLIDER_STEPS,
  sizeToSlider,
  sliderToSize,
  stepSize,
} from "../../utils/sizeScale";
import styles from "./SizeSlider.module.css";

/**
 * Slider de tamaño del borde izquierdo: asoma a medias y se despliega al
 * pasar el ratón, al tocarlo o al llegar con el teclado.
 *
 * - modo Dibujar: tamaño del pincel actual;
 * - modo Texto: tamaño de letra del texto seleccionado, que crece o encoge
 *   alrededor de su centro (un solo paso del historial por arrastre),
 *   también mientras se escribe.
 *
 * Escala cuadrática (ver `sizeScale`): más recorrido para los tamaños
 * pequeños.
 */
const SizeSlider = () => {
  const mode = useEditorStore((state) => state.mode);
  const brushSize = useEditorStore((state) => selectCurrentBrush(state).size);
  const selectedText = useEditorStore(selectSelectedText);
  const setBrushSize = useEditorStore((state) => state.setBrushSize);
  const canvasSize = useEditorStore((state) => state.canvasSize);

  if (mode === "draw") {
    return (
      <div className={styles.wrapper}>
        <VerticalSlider
          label="Tamaño del pincel"
          value={sizeToSlider(brushSize, BRUSH_SIZE_RANGE)}
          min={0}
          max={SLIDER_STEPS}
          valueText={`${brushSize} px`}
          onChange={(position) =>
            setBrushSize(sliderToSize(position, BRUSH_SIZE_RANGE))
          }
          onStep={(steps) =>
            setBrushSize(stepSize(brushSize, steps, BRUSH_SIZE_RANGE))
          }
        />
      </div>
    );
  }

  if (mode === "text" && selectedText) {
    const range = textSizeRange(canvasSize);
    const setTextSize = (fontSize: number) =>
      editTextStyle(
        selectedText.id,
        { fontSize },
        `fontSize:${selectedText.id}`
      );
    return (
      // Se puede usar mientras se escribe el texto, sin terminar de editarlo.
      <TextEditingControls>
        <div className={styles.wrapper}>
          <VerticalSlider
            label="Tamaño del texto"
            value={sizeToSlider(selectedText.fontSize, range)}
            min={0}
            max={SLIDER_STEPS}
            valueText={`${selectedText.fontSize} px`}
            onChange={(position) => setTextSize(sliderToSize(position, range))}
            onStep={(steps) =>
              setTextSize(stepSize(selectedText.fontSize, steps, range))
            }
          />
        </div>
      </TextEditingControls>
    );
  }

  return null;
};

export default SizeSlider;
