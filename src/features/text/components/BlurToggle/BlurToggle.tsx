import { toast } from "../../../../components/ui/Toast";
import { isBlurredText } from "../../../../editor/model/types";
import { useEditorStore } from "../../../../editor/store/editorStore";
import { selectSelectedText } from "../../../../editor/store/selectors";
import { BLUR_TOGGLE_LABEL, BoxBlurIcon } from "../../constants/boxBlur";
import { boxBlurObstacle, setBoxBlur } from "../../utils/boxBlur";
import BoxEffectToggle from "../BoxEffectToggle/BoxEffectToggle";

/**
 * «Fondo desenfocado» del texto seleccionado (sin un texto seleccionado no
 * sale): su caja de fondo desenfoca lo que tiene debajo. La intensidad se
 * ajusta en «Fuente y estilo».
 *
 * Sin caja de fondo o con «Fondo líquido» se ve desactivado y, al pulsarlo, un
 * aviso explica por qué.
 */
const BlurToggle = () => {
  const text = useEditorStore(selectSelectedText);
  if (!text) return null;

  const obstacle = boxBlurObstacle(text.background);
  const isActive = isBlurredText(text);
  return (
    <BoxEffectToggle
      icon={BoxBlurIcon}
      label={BLUR_TOGGLE_LABEL}
      isActive={isActive}
      isUnavailable={obstacle !== null}
      onClick={() => {
        if (obstacle) toast.error(obstacle);
        else setBoxBlur(text, !isActive);
      }}
    />
  );
};

export default BlurToggle;
