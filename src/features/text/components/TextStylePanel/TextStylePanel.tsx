import { useState } from "react";
import { setAdjusting } from "../../../../components/ui/adjusting";
import { Checkbox } from "../../../../components/ui/Checkbox";
import { Segmented } from "../../../../components/ui/Segmented";
import { Slider } from "../../../../components/ui/Slider";
import { ToggleSection } from "../../../../components/ui/ToggleSection";
import { ToggleSectionGroup } from "../../../../components/ui/ToggleSectionGroup";
import { ColorField } from "../../../../components/ui/ColorField";
import { InfoTooltip } from "../../../../components/ui/Tooltip";
import {
  paintedStrokeColor,
  paintedTextColor,
} from "../../../../editor/elements/boxTextColor";
import {
  boxColorPatch,
  boxTogglePatch,
  isTextMatchedToBox,
  textDesignOf,
  textDesignPatch,
  textFillPatch,
} from "../../../../editor/elements/textDesign";
import { COLOR_PRESETS } from "../../../../editor/engine/fill/presets";
import {
  isBlurredText,
  type Gradient,
  type Rgba,
  type TextElement,
  type TextStyle,
} from "../../../../editor/model/types";
import { editTextStyle } from "../../../../editor/stage/editTextStyle";
import { useEditorStore } from "../../../../editor/store/editorStore";
import AnimationSection from "../AnimationSection/AnimationSection";
import TextGradientEditor from "../TextGradientEditor/TextGradientEditor";
import styles from "./TextStylePanel.module.css";
import { DEFAULT_TEXT_GRADIENT } from "../../constants/textGradientPresets";
import {
  BOX_COLOR_HELP,
  BOX_COLOR_LABEL,
  BOX_TOGGLE_LABEL,
} from "../../constants/textBackground";
import { BLUR_TOGGLE_LABEL, BoxBlurIcon } from "../../constants/boxBlur";
import {
  BOX_DESIGN_ITEMS,
  DESIGN_LABEL,
  TEXT_DESIGN_OPTIONS,
} from "../../constants/textDesign";
import {
  SHADOW_TOGGLE_LABEL,
  TextShadowIcon,
} from "../../constants/textShadow";
import {
  STROKE_AUTO_CONTRAST_LABEL,
  STROKE_TOGGLE_LABEL,
  TextStrokeIcon,
} from "../../constants/textStroke";
import { boxBlurObstacle, setBoxBlur } from "../../utils/boxBlur";
import { boxColorPickerProps, withPaintedBoxColor } from "../../utils/boxColor";
import { activeTextFill, type TextFill } from "../../utils/textFill";

const percent = (value: number) => `${Math.round(value)} %`;

/**
 * Sección «Estilo» del texto seleccionado: interlineado, interletrado, color
 * propio o degradado, contorno, sombra, caja de fondo y su desenfoque, y su
 * animación de entrada. Las medidas van en % del tamaño de letra (la intensidad
 * del desenfoque, no).
 *
 * Arrastrar un slider o un selector de color crea un solo paso del historial
 * (mergeKey por ajuste).
 */
const TextStylePanel = ({ text }: { text: TextElement }) => {
  const editElement = useEditorStore((state) => state.editElement);
  // El degradado que había al desactivarlo: al volver a activarlo no se pierde.
  // Se guarda al desactivarlo, no en cada cambio, porque Deshacer también lo
  // cambia.
  const [lastGradient, setLastGradient] = useState<Gradient>(
    text.gradient ?? DEFAULT_TEXT_GRADIENT
  );

  const edit = (patch: Partial<TextStyle>, mergeKey?: string) =>
    editElement(text.id, patch, mergeKey && `${mergeKey}:${text.id}`);
  // El interletrado, el margen de la caja de fondo y activarla o quitarla
  // cambian el tamaño de la caja del texto: se hace sin mover su centro. Las
  // esquinas no lo cambian, y van por `edit`.
  const editKeepingCenter = (patch: Partial<TextStyle>, mergeKey?: string) =>
    editTextStyle(text.id, patch, mergeKey && `${mergeKey}:${text.id}`);
  // Igual con el color propio: al volver a activarlo sale el último elegido.
  // La primera vez, el que ya se ve, para que activarlo no cambie nada.
  const [lastCustomColor, setLastCustomColor] = useState<Rgba>(
    paintedTextColor(text)
  );
  // «Color propio» y «Degradado» van en un grupo: solo uno a la vez (o
  // ninguno). Cambiar de uno a otro es un solo paso del historial.
  const changeFill = (fill: TextFill | null) => {
    if (text.gradient) setLastGradient(text.gradient);
    if (text.customColor) setLastCustomColor(text.customColor);
    edit(
      textFillPatch(text, {
        customColor: fill === "customColor" ? lastCustomColor : null,
        gradient: fill === "gradient" ? lastGradient : null,
      })
    );
  };

  const { stroke, shadow, background } = text;
  const design = textDesignOf(text);

  // El último color elegido para el contorno: sale al desmarcar «Contraste
  // automático». Hasta elegir uno (null), sale el que ya se ve, para que
  // desmarcarla no cambie nada.
  const [lastStrokeColor, setLastStrokeColor] = useState<Rgba | null>(
    stroke.customColor
  );
  const setStrokeAutoContrast = (isAutomatic: boolean) => {
    if (stroke.customColor) setLastStrokeColor(stroke.customColor);
    edit({
      stroke: {
        ...stroke,
        customColor: isAutomatic
          ? null
          : (lastStrokeColor ?? paintedStrokeColor(text)),
      },
    });
  };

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
      <Slider
        label="Interletrado"
        min={-10}
        max={30}
        value={Math.round(text.letterSpacing * 100)}
        valueText={percent(text.letterSpacing * 100)}
        onChange={(value) =>
          editKeepingCenter({ letterSpacing: value / 100 }, "letterSpacing")
        }
      />

      <ToggleSectionGroup
        label="Relleno del texto"
        activeId={activeTextFill(text)}
        onChange={changeFill}
        items={[
          {
            id: "customColor",
            title: "Color propio",
            titleAction: (
              <InfoTooltip label="Sobre Color propio" side="top">
                Pinta las letras de este color. Si la caja lleva el color
                principal, las letras ya no cambian con él.
              </InfoTooltip>
            ),
            content: text.customColor && (
              <ColorField
                label="Color del texto"
                color={text.customColor}
                swatches={COLOR_PRESETS}
                onChange={(customColor) =>
                  edit(
                    textFillPatch(text, { customColor, gradient: null }),
                    "customColor"
                  )
                }
              />
            ),
          },
          {
            id: "gradient",
            title: "Degradado",
            content: text.gradient && (
              <TextGradientEditor
                gradient={text.gradient}
                onChange={(gradient, mergeKey) => edit({ gradient }, mergeKey)}
              />
            ),
          },
        ]}
      />

      <ToggleSection
        title={STROKE_TOGGLE_LABEL}
        icon={TextStrokeIcon}
        isEnabled={stroke.isEnabled}
        onToggle={(isEnabled) => edit({ stroke: { ...stroke, isEnabled } })}
      >
        {/* Elegir un color desmarca «Contraste automático». */}
        <ColorField
          label="Color del contorno"
          labelAction={
            <InfoTooltip label="Sobre Color del contorno" side="top">
              Con «{STROKE_AUTO_CONTRAST_LABEL}», el contorno es negro con un
              texto claro y blanco con uno oscuro, y cambia solo al cambiar el
              texto. Al elegir un color, se desactiva.
            </InfoTooltip>
          }
          color={paintedStrokeColor(text)}
          onChange={(customColor) =>
            edit({ stroke: { ...stroke, customColor } }, "strokeColor")
          }
        />
        <Checkbox
          label={STROKE_AUTO_CONTRAST_LABEL}
          isChecked={stroke.customColor === null}
          onChange={setStrokeAutoContrast}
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
        title={SHADOW_TOGGLE_LABEL}
        icon={TextShadowIcon}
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
        // El de «Diseño», que cambia con él: dice si hay caja y qué lleva.
        icon={TEXT_DESIGN_OPTIONS[design].icon}
        isEnabled={background.isEnabled}
        onToggle={(isEnabled) =>
          editKeepingCenter(boxTogglePatch(text, isEnabled))
        }
      >
        {/* Como el botón «Diseño» de la barra, sin el de «solo texto»: esa es
            la casilla. */}
        <Segmented
          label={DESIGN_LABEL}
          className={styles.boxDesign}
          isIconOnly
          value={design === "textOnly" ? null : design}
          onChange={(nextDesign) => edit(textDesignPatch(text, nextDesign))}
          items={BOX_DESIGN_ITEMS}
        />
        <ColorField
          label={BOX_COLOR_LABEL}
          labelAction={
            <InfoTooltip label="Sobre Color de la caja" side="top">
              {isTextMatchedToBox(text)
                ? BOX_COLOR_HELP.textMatched
                : BOX_COLOR_HELP.boxOnly}
            </InfoTooltip>
          }
          {...boxColorPickerProps(background)}
          onChange={(color) =>
            edit(
              boxColorPatch(text, withPaintedBoxColor(background, color)),
              "backgroundColor"
            )
          }
        />
        <Slider
          label="Margen"
          min={15}
          max={75}
          value={Math.round(background.padding * 100)}
          valueText={percent(background.padding * 100)}
          onChange={(value) =>
            editKeepingCenter(
              { background: { ...background, padding: value / 100 } },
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

      <ToggleSection
        title={BLUR_TOGGLE_LABEL}
        icon={BoxBlurIcon}
        isEnabled={isBlurredText(text)}
        onToggle={(isBlurred) => setBoxBlur(text, isBlurred)}
        unavailableReason={boxBlurObstacle(background)}
      >
        <Slider
          label="Intensidad"
          min={10}
          max={100}
          value={Math.round(background.blur * 100)}
          valueText={percent(background.blur * 100)}
          onChange={(value) =>
            edit(
              { background: { ...background, blur: value / 100 } },
              "backgroundBlur"
            )
          }
          // Al arrastrar, el panel se aparta: la vista previa no muestra el
          // desenfoque, y en el móvil el panel puede tapar el texto.
          onDraggingChange={setAdjusting}
        />
      </ToggleSection>

      <AnimationSection text={text} />
    </div>
  );
};

export default TextStylePanel;
