import { useState } from "react";
import { Slider } from "../../../../components/ui/Slider";
import { ToggleSection } from "../../../../components/ui/ToggleSection";
import { ColorField } from "../../../../components/ui/ColorField";
import { InfoTooltip } from "../../../../components/ui/Tooltip";
import { paintedTextColor } from "../../../../editor/elements/boxTextColor";
import { COLOR_PRESETS } from "../../../../editor/engine/fill/presets";
import type {
  Gradient,
  Rgba,
  TextBackground,
  TextElement,
  TextStyle,
} from "../../../../editor/model/types";
import { editTextStyle } from "../../../../editor/stage/editTextStyle";
import { useEditorStore } from "../../../../editor/store/editorStore";
import TextGradientEditor from "../TextGradientEditor/TextGradientEditor";
import styles from "./TextStylePanel.module.css";
import { DEFAULT_TEXT_GRADIENT } from "../../constants/textGradientPresets";
import { BOX_TOGGLE_LABEL } from "../../constants/textBackground";

const percent = (value: number) => `${Math.round(value)} %`;

/**
 * Sección «Estilo» del texto seleccionado: interlineado, color propio,
 * degradado, contorno, sombra y caja de fondo. Las medidas van en % del
 * tamaño de letra.
 *
 * Arrastrar un slider o un selector de color crea un solo paso del historial
 * (mergeKey por ajuste).
 */
const TextStylePanel = ({ text }: { text: TextElement }) => {
  const editElement = useEditorStore((state) => state.editElement);
  // El degradado que había al desactivarlo: al volver a activarlo no se pierde.
  // Se guarda al desactivarlo, no en cada cambio, porque también se edita
  // desde el botón de color de la barra (`TextGradientControl`).
  const [lastGradient, setLastGradient] = useState<Gradient>(
    text.gradient ?? DEFAULT_TEXT_GRADIENT
  );

  const edit = (patch: Partial<TextStyle>, mergeKey?: string) =>
    editElement(text.id, patch, mergeKey && `${mergeKey}:${text.id}`);
  // El margen de la caja de fondo y activarla o quitarla cambian el tamaño de
  // la caja del texto: se hace sin mover su centro. Las esquinas no lo
  // cambian, y van por `edit`.
  const editBox = (background: TextBackground, mergeKey?: string) =>
    editTextStyle(
      text.id,
      { background },
      mergeKey && `${mergeKey}:${text.id}`
    );
  const toggleGradient = (isEnabled: boolean) => {
    if (text.gradient) setLastGradient(text.gradient);
    edit({ gradient: isEnabled ? lastGradient : null });
  };
  // Igual con el color propio: al volver a activarlo sale el último elegido.
  // La primera vez, el que ya se ve, para que activarlo no cambie nada.
  const [lastCustomColor, setLastCustomColor] = useState<Rgba>(
    paintedTextColor(text)
  );
  const toggleCustomColor = (isEnabled: boolean) => {
    if (text.customColor) setLastCustomColor(text.customColor);
    edit({ customColor: isEnabled ? lastCustomColor : null });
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
        title="Color propio"
        isEnabled={text.customColor !== null}
        onToggle={toggleCustomColor}
        titleAction={
          <InfoTooltip label="Sobre Color propio" side="top">
            Al activarlo, se desactiva el contraste automático: el texto ya no
            cambia solo a blanco o negro según el color de la caja de fondo.
          </InfoTooltip>
        }
      >
        {text.customColor && (
          <ColorField
            label="Color del texto"
            color={text.customColor}
            swatches={COLOR_PRESETS}
            onChange={(customColor) => edit({ customColor }, "customColor")}
          />
        )}
      </ToggleSection>

      <ToggleSection
        title="Degradado"
        isEnabled={text.gradient !== null}
        onToggle={toggleGradient}
      >
        {text.gradient && (
          <TextGradientEditor
            gradient={text.gradient}
            onChange={(gradient, mergeKey) => edit({ gradient }, mergeKey)}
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
        title={BOX_TOGGLE_LABEL}
        isEnabled={background.isEnabled}
        onToggle={(isEnabled) => editBox({ ...background, isEnabled })}
      >
        {/* El color de la caja va en la barra del texto (`TextBoxColorControl`). */}
        <Slider
          label="Margen"
          min={15}
          max={75}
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
          min={10}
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
