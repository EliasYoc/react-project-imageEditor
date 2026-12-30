import { ToggleGroup } from "radix-ui";
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentProps,
  type WheelEvent,
} from "react";
import { ColorPicker } from "../../../../components/ui/ColorPicker";
import { ResponsivePopover } from "../../../../components/ui/ResponsivePopover";
import { Tooltip } from "../../../../components/ui/Tooltip";
import { isSameRgb } from "../../../../editor/elements/boxTextColor";
import {
  mainColorPatch,
  mainTextColor,
} from "../../../../editor/elements/textDesign";
import { COLOR_PRESETS } from "../../../../editor/engine/fill/presets";
import { rgbaToCss, rgbaToHex } from "../../../../editor/model/color";
import type { Rgba, TextElement } from "../../../../editor/model/types";
import TextEditingControls from "../../../../editor/stage/textEditor/TextEditingControls";
import { useEditorStore } from "../../../../editor/store/editorStore";
import { MAIN_COLORS, MORE_COLORS_LABEL } from "../../constants/mainColorRow";
import { MAIN_COLOR_LABEL } from "../../constants/textDesign";
import { verticalWheelTurn } from "../../utils/verticalWheelTurn";
import styles from "./MainColorRow.module.css";

/**
 * Lo que se ve de la fila a cada lado del color elegido, en píxeles: el de al
 * lado, para que se note que hay más.
 */
const PEEK = 44;

/**
 * Desliza la fila lo justo para ver el color elegido. Si ya se ve, no se mueve:
 * al probar varios seguidos, cada uno sigue en su sitio. Sin `scrollIntoView`,
 * que en el iPhone movería también la página con el teclado abierto.
 */
const showChosen = (list: HTMLElement | null, behavior: ScrollBehavior) => {
  const chosen = list?.querySelector<HTMLElement>('[aria-checked="true"]');
  if (!list || !chosen) return;
  const start = chosen.offsetLeft - PEEK;
  const end = chosen.offsetLeft + chosen.offsetWidth + PEEK;
  const left = Math.max(
    Math.min(list.scrollLeft, start),
    end - list.clientWidth
  );
  list.scrollTo({ left, behavior });
};

const scrollWithMouseWheel = (event: WheelEvent<HTMLElement>) => {
  const turn = verticalWheelTurn(event);
  if (turn !== null) {
    event.currentTarget.scrollBy({ left: turn, behavior: "instant" });
  }
};

interface MoreColorsButtonProps extends ComponentProps<"button"> {
  /** El color del texto, si no está en la fila: se ve dentro del botón. */
  customColor: Rgba | null;
}

/** El círculo arcoíris. Pasa al <button> lo que le da `ResponsivePopover`. */
const MoreColorsButton = ({ customColor, ...props }: MoreColorsButtonProps) => (
  <Tooltip label={MORE_COLORS_LABEL} side="top">
    <button
      type="button"
      className={styles.option}
      aria-label={
        customColor
          ? `${MORE_COLORS_LABEL}: ${rgbaToHex(customColor)}`
          : MORE_COLORS_LABEL
      }
      data-chosen={customColor ? true : undefined}
      {...props}
    >
      <span className={styles.rainbow}>
        <span
          style={
            customColor
              ? { backgroundColor: rgbaToCss(customColor) }
              : undefined
          }
        />
      </span>
    </button>
  </Tooltip>
);

/**
 * La fila de colores de «Color principal»: el de las letras o el de la caja,
 * según el diseño (ver `textDesign.ts`). El otro sale solo. Se elige al
 * pulsarlo; deslizar la fila no elige, a diferencia de las de fuentes y filtros
 * (`WheelRow`): el texto pasaría por todos los colores hasta llegar al suyo.
 *
 * Al principio, siempre a la vista, «Más colores» abre el selector completo. Si
 * el color del texto no está en la fila, lo muestra ese botón. No lleva
 * transparencia: la de la caja está en «Fuente y estilo».
 */
const MainColorRow = ({ text }: { text: TextElement }) => {
  const editElement = useEditorStore((state) => state.editElement);
  const [isPickerOpen, setIsPickerOpen] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);

  const mainColor = mainTextColor(text);
  const chosenName = MAIN_COLORS.find(({ color }) =>
    isSameRgb(color, mainColor)
  )?.name;

  // Arrastrar en el selector es un solo paso del historial (la mergeKey).
  const changeMainColor = (next: Rgba) =>
    editElement(
      text.id,
      { ...mainColorPatch(text, next), barStyle: { mainColor: next } },
      `mainColor:${text.id}`
    );

  // Al abrir la fila, sin recorrido: el color elegido ya está a la vista.
  useLayoutEffect(() => showChosen(listRef.current, "instant"), []);
  useEffect(() => showChosen(listRef.current, "auto"), [chosenName, text.id]);

  return (
    <TextEditingControls>
      <div className={styles.row}>
        <ResponsivePopover
          label={MAIN_COLOR_LABEL}
          open={isPickerOpen}
          onOpenChange={setIsPickerOpen}
          trigger={
            <MoreColorsButton customColor={chosenName ? null : mainColor} />
          }
        >
          <ColorPicker
            color={mainColor}
            swatches={COLOR_PRESETS}
            onChange={changeMainColor}
          />
        </ResponsivePopover>
        <ToggleGroup.Root
          ref={listRef}
          type="single"
          loop={false}
          aria-label={MAIN_COLOR_LABEL}
          value={chosenName ?? ""}
          // Al pulsar el elegido llega "": no se deselecciona.
          onValueChange={(name) => {
            const picked = MAIN_COLORS.find((option) => option.name === name);
            if (picked) changeMainColor(picked.color);
          }}
          className={styles.list}
          onWheel={scrollWithMouseWheel}
        >
          {MAIN_COLORS.map(({ name, color }) => (
            <Tooltip key={name} label={name} side="top">
              <ToggleGroup.Item
                value={name}
                aria-label={name}
                className={styles.option}
              >
                <span
                  className={styles.swatch}
                  style={{ backgroundColor: rgbaToCss(color) }}
                />
              </ToggleGroup.Item>
            </Tooltip>
          ))}
        </ToggleGroup.Root>
      </div>
    </TextEditingControls>
  );
};

export default MainColorRow;
