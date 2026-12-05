import { VerticalSlider } from "../../../../components/ui/VerticalSlider";
import {
  BRUSH_SIZE_RANGE,
  TEXT_SIZE_RANGE,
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
} from "../../utils/sizeScale";
import styles from "./SizeSlider.module.css";

/** Pasos del slider (de SLIDER_STEPS): con el teclado se nota el cambio. */
const SIZE_STEP = 5;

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

  if (mode === "draw") {
    return (
      <div className={styles.wrapper}>
        <VerticalSlider
          label="Tamaño del pincel"
          value={sizeToSlider(brushSize, BRUSH_SIZE_RANGE)}
          min={0}
          max={SLIDER_STEPS}
          step={SIZE_STEP}
          valueText={`${brushSize} px`}
          onChange={(position) =>
            setBrushSize(sliderToSize(position, BRUSH_SIZE_RANGE))
          }
        />
      </div>
    );
  }

  if (mode === "text" && selectedText) {
    return (
      // Se puede usar mientras se escribe el texto, sin terminar de editarlo.
      <TextEditingControls>
        <div className={styles.wrapper}>
          <VerticalSlider
            label="Tamaño del texto"
            value={sizeToSlider(selectedText.fontSize, TEXT_SIZE_RANGE)}
            min={0}
            max={SLIDER_STEPS}
            step={SIZE_STEP}
            valueText={`${selectedText.fontSize} px`}
            onChange={(position) =>
              editTextStyle(
                selectedText.id,
                { fontSize: sliderToSize(position, TEXT_SIZE_RANGE) },
                `fontSize:${selectedText.id}`
              )
            }
          />
        </div>
      </TextEditingControls>
    );
  }

  return null;
};

export default SizeSlider;
