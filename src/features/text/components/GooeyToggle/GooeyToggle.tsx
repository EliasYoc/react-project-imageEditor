import { Droplets } from "lucide-react";
import { useState } from "react";
import { toast } from "../../../../components/ui/Toast";
import { canPaintGooey } from "../../../../editor/engine/gooey/gooeyWebGl";
import { isGooeyText, maxGooeyTexts } from "../../../../editor/model/types";
import {
  editorStore,
  useEditorStore,
} from "../../../../editor/store/editorStore";
import {
  selectIsGooeyLimitReached,
  selectSelectedText,
} from "../../../../editor/store/selectors";
import {
  GOOEY_ENABLED_MESSAGE,
  GOOEY_NEEDS_BOX_MESSAGE,
  GOOEY_NOT_WITH_BLUR_MESSAGE,
  GOOEY_UNSUPPORTED_MESSAGE,
  gooeyLimitMessage,
} from "../../constants/gooey";
import BoxEffectToggle from "../BoxEffectToggle/BoxEffectToggle";

/** Si algún texto del documento, aparte de `id`, tiene «Fondo líquido». */
const hasOtherGooeyText = (id: string) =>
  editorStore
    .getState()
    .log.some((entry) => entry.id !== id && isGooeyText(entry));

/**
 * «Fondo líquido» del texto seleccionado (sin un texto seleccionado no sale):
 * su caja de fondo se funde con la de otro texto que también lo tenga al
 * acercarse.
 *
 * Al activarlo, si ningún otro texto lo tiene, un aviso explica cómo se ve:
 * con un texto solo, nada cambia. Si ya hay otro, se ve al acercarlos y el
 * aviso sobraría.
 *
 * Se ve desactivado y al pulsarlo un aviso explica por qué:
 * - sin WebGL 2;
 * - en un texto sin caja de fondo: sin ella no hay nada que fundir. Si la
 *   tenía con el efecto y se la quitan, el efecto vuelve al poner la caja;
 * - con «Fondo desenfocado»: no se combinan;
 * - en un texto sin el efecto, cuando ya lo tienen `maxGooeyTexts()` textos
 *   (5 en un móvil, 8 en un ordenador).
 *   Quitarlo de uno que lo tiene siempre se puede.
 */
const GooeyToggle = () => {
  const text = useEditorStore(selectSelectedText);
  const isLimitReached = useEditorStore(selectIsGooeyLimitReached);
  const editElement = useEditorStore((state) => state.editElement);
  const [isSupported] = useState(canPaintGooey);
  if (!text) return null;

  const isGooey = isGooeyText(text);
  // `isGooeyText` es un type guard: con `isGooey` falso, TypeScript
  // daría `text` por imposible. Por eso se leen antes sus datos.
  const { id, background } = text;
  const hasBox = background.isEnabled;
  const isOverLimit = !isGooey && isLimitReached;
  const isUnavailable =
    !isSupported || !hasBox || background.isBlurred || isOverLimit;

  const toggleGooey = () => {
    if (!isSupported) {
      toast.error(GOOEY_UNSUPPORTED_MESSAGE);
      return;
    }
    if (!hasBox) {
      toast.error(GOOEY_NEEDS_BOX_MESSAGE);
      return;
    }
    if (background.isBlurred) {
      toast.error(GOOEY_NOT_WITH_BLUR_MESSAGE);
      return;
    }
    if (isOverLimit) {
      toast.error(gooeyLimitMessage(maxGooeyTexts()));
      return;
    }
    editElement(id, { background: { ...background, isGooey: !isGooey } });
    if (!isGooey && !hasOtherGooeyText(id)) {
      toast.success(GOOEY_ENABLED_MESSAGE);
    }
  };

  return (
    <BoxEffectToggle
      icon={Droplets}
      label="Fondo líquido"
      isActive={isGooey}
      isUnavailable={isUnavailable}
      onClick={toggleGooey}
    />
  );
};

export default GooeyToggle;
