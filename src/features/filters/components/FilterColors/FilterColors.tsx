import { useId, useState } from "react";
import { ColorButton } from "../../../../components/ui/ColorButton";
import { ColorPopover } from "../../../../components/ui/ColorPopover";
import type { Rgba } from "../../../../editor/model/types";
import styles from "./FilterColors.module.css";

interface FilterColorsProps {
  label: string;
  colors: readonly Rgba[];
  /** Los colores de partida: salen como colores rápidos, para volver a ellos. */
  defaultColors: readonly Rgba[];
  /** `index`: el color que cambió. */
  onChange: (colors: readonly Rgba[], index: number) => void;
}

/** La muestra con el selector abierto y el elemento al que apunta el globo. */
interface OpenColor {
  index: number;
  element: HTMLElement;
}

/**
 * Una fila de muestras redondas, una por color del filtro. Al tocar una se
 * abre su selector en un globo que apunta a ella, como en las muestras de
 * «Manchas».
 */
const FilterColors = ({
  label,
  colors,
  defaultColors,
  onChange,
}: FilterColorsProps) => {
  const labelId = useId();
  const [openColor, setOpenColor] = useState<OpenColor | null>(null);
  const openIndex = openColor?.index ?? 0;

  const changeOpenColor = (color: Rgba) =>
    onChange(
      colors.map((current, index) => (index === openIndex ? color : current)),
      openIndex
    );

  return (
    <div className={styles.field}>
      <span id={labelId} className={styles.label}>
        {label}
      </span>
      <div role="group" aria-labelledby={labelId} className={styles.swatches}>
        {colors.map((color, index) => (
          <ColorButton
            // La lista siempre tiene los mismos colores, en el mismo orden.
            key={index}
            label={`Color ${index + 1}`}
            color={color}
            aria-haspopup="dialog"
            aria-expanded={openColor?.index === index}
            onClick={(event) =>
              setOpenColor({ index, element: event.currentTarget })
            }
          />
        ))}
      </div>
      <ColorPopover
        label={`Color ${openIndex + 1}`}
        anchor={openColor?.element ?? null}
        onClose={() => setOpenColor(null)}
        color={colors[openIndex]}
        swatches={defaultColors}
        onChange={changeOpenColor}
      />
    </div>
  );
};

export default FilterColors;
