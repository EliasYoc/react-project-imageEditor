import { ToggleGroup } from "radix-ui";
import { classNames } from "../../../lib/classNames";
import type { IconComponent } from "../Button/IconButton";
import { Tooltip } from "../Tooltip";
import styles from "./Segmented.module.css";

export interface SegmentedItem<T extends string> {
  value: T;
  label: string;
  icon?: IconComponent;
  /**
   * El nombre para el lector de pantalla, si el texto y el icono no bastan
   * (p. ej. «50 % a la izquierda» para una flecha y «50 %»).
   */
  accessibleLabel?: string;
  disabled?: boolean;
  /**
   * Va fuera del fondo gris, a su derecha (como ⋮ junto a «Dibujar | Texto»),
   * pero sigue en el mismo grupo: las flechas también llegan a ella.
   */
  isApart?: boolean;
}

export interface SegmentedProps<T extends string> {
  /** Nombre del grupo para el lector de pantalla (p. ej. "Alineación"). */
  label: string;
  /** La opción elegida (null = ninguna). */
  value: T | null;
  onChange: (value: T) => void;
  /**
   * Al pulsar una opción (con el puntero, Enter o Espacio), también la que ya
   * está elegida: ahí `onChange` no se llama, porque no cambia nada.
   */
  onItemPress?: (value: T) => void;
  /** Al apretar una opción con el puntero, antes de soltar. */
  onItemPointerDown?: (value: T) => void;
  items: readonly SegmentedItem<T>[];
  /** Solo iconos: el texto queda como nombre accesible y tooltip. */
  isIconOnly?: boolean;
  size?: "sm" | "md";
  /**
   * Opciones apretadas: menos margen y el icono más pequeño y pegado al
   * texto. Así caben cinco con icono, como «← 100 %», en un móvil de 320 px.
   */
  isCompact?: boolean;
  /** Las opciones una debajo de otra (las flechas arriba y abajo cambian de opción). */
  isVertical?: boolean;
  className?: string;
}

/**
 * Opciones excluyentes (modo, alineación, forma…). Es un grupo de radio
 * accesible: Tab entra en la opción elegida, las flechas cambian de opción y
 * el lector anuncia "1 de 3, seleccionado". Antes eran botones sueltos con
 * `aria-pressed` que había que recorrer uno a uno con Tab.
 */
export function Segmented<T extends string>({
  label,
  value,
  onChange,
  onItemPress,
  onItemPointerDown,
  items,
  isIconOnly = false,
  size = "md",
  isCompact = false,
  isVertical = false,
  className,
}: SegmentedProps<T>) {
  const renderItem = ({
    value: itemValue,
    label: itemLabel,
    icon: Icon,
    accessibleLabel,
    disabled,
  }: SegmentedItem<T>) => {
    const item = (
      <ToggleGroup.Item
        key={itemValue}
        value={itemValue}
        disabled={disabled}
        aria-label={isIconOnly ? itemLabel : accessibleLabel}
        className={styles.item}
        onClick={onItemPress && (() => onItemPress(itemValue))}
        onPointerDown={
          onItemPointerDown && (() => onItemPointerDown(itemValue))
        }
      >
        {Icon && <Icon aria-hidden="true" />}
        {!isIconOnly && <span>{itemLabel}</span>}
      </ToggleGroup.Item>
    );
    return isIconOnly ? (
      <Tooltip key={itemValue} label={itemLabel}>
        {item}
      </Tooltip>
    ) : (
      item
    );
  };

  const apartItems = items.filter((item) => item.isApart);
  const hasApartItems = apartItems.length > 0;

  return (
    <ToggleGroup.Root
      type="single"
      aria-label={label}
      value={value ?? ""}
      // Volver a pulsar la opción elegida no la deselecciona (llegaría "").
      onValueChange={(next) => next && onChange(next as T)}
      // Sin orientación (en horizontal), Radix acepta las cuatro flechas.
      orientation={isVertical ? "vertical" : undefined}
      className={classNames(
        styles.group,
        styles[size],
        isCompact && styles.compact,
        isVertical && styles.vertical,
        hasApartItems && styles.hasApartItems,
        className
      )}
    >
      {hasApartItems ? (
        <>
          <div className={styles.track}>
            {items.filter((item) => !item.isApart).map(renderItem)}
          </div>
          {apartItems.map(renderItem)}
        </>
      ) : (
        items.map(renderItem)
      )}
    </ToggleGroup.Root>
  );
}
