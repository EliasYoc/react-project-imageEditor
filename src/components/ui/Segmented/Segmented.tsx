import { ToggleGroup } from "radix-ui";
import type { ComponentProps, ReactNode } from "react";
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
  /**
   * A continuación de las opciones, sobre el mismo fondo: uno o varios
   * `SegmentedButton`. Queda fuera del grupo de radio (se llega con Tab).
   */
  trailing?: ReactNode;
  className?: string;
}

export interface SegmentedButtonProps extends Omit<
  ComponentProps<"button">,
  "children"
> {
  label: string;
  icon: IconComponent;
  /** Solo el icono: el texto queda como nombre accesible y tooltip. */
  isIconOnly?: boolean;
}

/**
 * Un botón con el aspecto de una opción de `Segmented`, para su `trailing`:
 * hace algo (p. ej. abrir un panel), pero no se elige ni queda marcado.
 */
export function SegmentedButton({
  label,
  icon: Icon,
  isIconOnly = false,
  className,
  ...props
}: SegmentedButtonProps) {
  const button = (
    <button
      type="button"
      aria-label={isIconOnly ? label : undefined}
      className={classNames(styles.item, className)}
      {...props}
    >
      <Icon aria-hidden="true" />
      {!isIconOnly && <span>{label}</span>}
    </button>
  );
  return isIconOnly ? <Tooltip label={label}>{button}</Tooltip> : button;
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
  trailing,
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

  const groupClassName = classNames(
    styles.group,
    styles[size],
    isCompact && styles.compact,
    isVertical && styles.vertical,
    hasApartItems && styles.hasApartItems,
    className
  );

  const options = (
    <ToggleGroup.Root
      type="single"
      aria-label={label}
      value={value ?? ""}
      // Volver a pulsar la opción elegida no la deselecciona (llegaría "").
      onValueChange={(next) => next && onChange(next as T)}
      // Sin orientación (en horizontal), Radix acepta las cuatro flechas.
      orientation={isVertical ? "vertical" : undefined}
      className={trailing ? styles.options : groupClassName}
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

  return trailing ? (
    <div className={groupClassName}>
      {options}
      {trailing}
    </div>
  ) : (
    options
  );
}
