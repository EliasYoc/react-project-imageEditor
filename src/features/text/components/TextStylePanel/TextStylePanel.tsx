import { useState } from "react";
import { Slider } from "../../../../components/ui/Slider";
import { ToggleSection } from "../../../../components/ui/ToggleSection";
import { ColorField } from "../../../../components/ui/ColorField";
import type {
  Gradient,
  TextBackground,
  TextElement,
  TextStyle,
} from "../../../../editor/model/types";
import { editTextStyle } from "../../../../editor/stage/editTextStyle";
import { useEditorStore } from "../../../../editor/store/editorStore";
import TextGradientEditor from "../TextGradientEditor/TextGradientEditor";
import styles from "./TextStylePanel.module.css";
import { DEFAULT_TEXT_GRADIENT } from "../../constants/textGradientPresets";

type ColorTarget = "gradient" | "stroke" | "shadow" | "background";

const percent = (value: number) => `${Math.round(value)} %`;

/**
 * Sección «Estilo» del texto seleccionado: interlineado, degradado, contorno,
 * sombra y caja de fondo. Las medidas van en % del tamaño de letra.
 *
 * Arrastrar un slider o un selector de color crea un solo paso del historial
 * (mergeKey por ajuste).
 */
const TextStylePanel = ({ text }: { text: TextElement }) => {
  const editElement = useEditorStore((state) => state.editElement);
  const [openColor, setOpenColor] = useState<ColorTarget | null>(null);
  // El degradado que había al desactivarlo: al volver a activarlo no se pierde.
  // Se guarda al desactivarlo, no en cada cambio, porque también se edita
  // desde el botón de color de la barra (`TextColorControl`).
  const [lastGradient, setLastGradient] = useState<Gradient>(
    text.gradient ?? DEFAULT_TEXT_GRADIENT
  );

  const edit = (patch: Partial<TextStyle>, mergeKey?: string) =>
    editElement(text.id, patch, mergeKey && `${mergeKey}:${text.id}`);
  // El margen de la caja de fondo y activarla o quitarla cambian el tamaño de
  // la caja del texto: se hace sin mover su centro. El color y las esquinas no
  // lo cambian, y van por `edit`.
  const editBox = (background: TextBackground, mergeKey?: string) =>
    editTextStyle(
      text.id,
      { background },
      mergeKey && `${mergeKey}:${text.id}`
    );
  const toggleColor = (target: ColorTarget) =>
    setOpenColor(openColor === target ? null : target);
  const toggleGradient = (isEnabled: boolean) => {
    if (text.gradient) setLastGradient(text.gradient);
    edit({ gradient: isEnabled ? lastGradient : null });
  };

  const { stroke, shadow, background } = text;

  return (
    <div className={styles.panel}>
      <Slider
        label="Interlineado"
        min={80}
        max={200}
        step={5}
        value={Math.round(text.lineHeight * 100)}
        valueText={text.lineHeight.toFixed(2)}
        onChange={(value) => edit({ lineHeight: value / 100 }, "lineHeight")}
      />

      <ToggleSection
        title="Degradado"
        isEnabled={text.gradient !== null}
        onToggle={toggleGradient}
      >
        {text.gradient && (
          <TextGradientEditor
            gradient={text.gradient}
            onChange={(gradient, mergeKey) => edit({ gradient }, mergeKey)}
            isColorOpen={openColor === "gradient"}
            onToggleColor={() => toggleColor("gradient")}
          />
        )}
      </ToggleSection>

      <ToggleSection
        title="Contorno"
        isEnabled={stroke.isEnabled}
        onToggle={(isEnabled) => edit({ stroke: { ...stroke, isEnabled } })}
      >
        <ColorField
          label="Color del contorno"
          color={stroke.color}
          isOpen={openColor === "stroke"}
          onToggle={() => toggleColor("stroke")}
          onChange={(color) =>
            edit({ stroke: { ...stroke, color } }, "strokeColor")
          }
        />
        <Slider
          label="Grosor"
          min={1}
          max={25}
          value={Math.round(stroke.width * 100)}
          valueText={percent(stroke.width * 100)}
          onChange={(value) =>
            edit({ stroke: { ...stroke, width: value / 100 } }, "strokeWidth")
          }
        />
      </ToggleSection>

      <ToggleSection
        title="Sombra"
        isEnabled={shadow.isEnabled}
        onToggle={(isEnabled) => edit({ shadow: { ...shadow, isEnabled } })}
      >
        <ColorField
          label="Color de la sombra"
          color={shadow.color}
          isOpen={openColor === "shadow"}
          onToggle={() => toggleColor("shadow")}
          onChange={(color) =>
            edit({ shadow: { ...shadow, color } }, "shadowColor")
          }
        />
        <Slider
          label="Desenfoque"
          min={0}
          max={50}
          value={Math.round(shadow.blur * 100)}
          valueText={percent(shadow.blur * 100)}
          onChange={(value) =>
            edit({ shadow: { ...shadow, blur: value / 100 } }, "shadowBlur")
          }
        />
        <Slider
          label="Distancia"
          min={0}
          max={30}
          value={Math.round(shadow.offset * 100)}
          valueText={percent(shadow.offset * 100)}
          onChange={(value) =>
            edit({ shadow: { ...shadow, offset: value / 100 } }, "shadowOffset")
          }
        />
      </ToggleSection>

      <ToggleSection
        title="Caja de fondo"
        isEnabled={background.isEnabled}
        onToggle={(isEnabled) => editBox({ ...background, isEnabled })}
      >
        <ColorField
          label="Color de la caja"
          color={background.color}
          isOpen={openColor === "background"}
          onToggle={() => toggleColor("background")}
          onChange={(color) =>
            edit({ background: { ...background, color } }, "backgroundColor")
          }
        />
        <Slider
          label="Margen"
          min={5}
          max={80}
          value={Math.round(background.padding * 100)}
          valueText={percent(background.padding * 100)}
          onChange={(value) =>
            editBox(
              { ...background, padding: value / 100 },
              "backgroundPadding"
            )
          }
        />
        <Slider
          label="Esquinas"
          min={0}
          max={100}
          value={Math.round(background.radius * 100)}
          valueText={percent(background.radius * 100)}
          onChange={(value) =>
            edit(
              { background: { ...background, radius: value / 100 } },
              "backgroundRadius"
            )
          }
        />
      </ToggleSection>
    </div>
  );
};

export default TextStylePanel;
