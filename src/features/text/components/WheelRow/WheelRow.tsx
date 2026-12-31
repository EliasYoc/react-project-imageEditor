import { ToggleGroup } from "radix-ui";
import type { CSSProperties, ReactNode } from "react";
import { Button } from "../../../../components/ui/Button";
import TextEditingControls from "../../../../editor/stage/textEditor/TextEditingControls";
import { useWheelRow, type WheelRowOptions } from "../../hooks/useWheelRow";
import styles from "./WheelRow.module.css";

export interface WheelRowItem<Id extends string> {
  id: Id;
  content: ReactNode;
  /** El nombre, si `content` no lo dice. */
  label?: string;
  style?: CSSProperties;
}

interface WheelRowProps<Id extends string> extends Omit<
  WheelRowOptions<Id>,
  "ids"
> {
  /** El nombre de la fila, para los lectores de pantalla. */
  label: string;
  items: readonly WheelRowItem<Id>[];
  /** Al pulsar una opción, también la que ya estaba elegida. */
  onItemClick?: () => void;
}

/**
 * Una fila de opciones encima de la barra del texto. Se elige al deslizarla
 * (la que queda en el centro), al pulsar una, con la rueda del ratón o con las
 * flechas del teclado. También mientras se escribe el texto.
 */
const WheelRow = <Id extends string>({
  label,
  items,
  chosenId,
  onItemClick,
  ...options
}: WheelRowProps<Id>) => {
  const { listRef, pick, ...listEvents } = useWheelRow({
    ...options,
    ids: items.map(({ id }) => id),
    chosenId,
  });
  return (
    <TextEditingControls>
      <ToggleGroup.Root
        ref={listRef}
        type="single"
        loop={false}
        aria-label={label}
        value={chosenId}
        // Al pulsar la elegida llega "": no se deselecciona.
        onValueChange={(id) => pick((id || chosenId) as Id)}
        className={styles.row}
        {...listEvents}
      >
        {items.map(({ id, content, label: itemLabel, style }) => (
          <ToggleGroup.Item key={id} value={id} asChild>
            <Button
              className={styles.item}
              style={style}
              aria-label={itemLabel}
              // Las flechas mueven el foco: la enfocada es la elegida.
              onFocus={() => pick(id)}
              onClick={onItemClick}
            >
              {content}
            </Button>
          </ToggleGroup.Item>
        ))}
      </ToggleGroup.Root>
    </TextEditingControls>
  );
};

export default WheelRow;
