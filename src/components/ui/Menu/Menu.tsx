import { Check } from "lucide-react";
import { DropdownMenu } from "radix-ui";
import { Fragment, type ReactElement } from "react";
import { createPortal } from "react-dom";
import type { IconComponent } from "../Button/IconButton";
import { useCountingOnOpenChange } from "../openOverlays";
import styles from "./Menu.module.css";

export interface MenuItem {
  label: string;
  icon?: IconComponent;
  onSelect: () => void;
  /** Acción destructiva (en rojo). */
  isDanger?: boolean;
  disabled?: boolean;
  /** El menú sigue abierto al elegirla (p. ej. acercar varias veces). */
  shouldKeepOpen?: boolean;
  /** Atajo de teclado, a la derecha (p. ej. "Ctrl+0"). */
  shortcut?: string;
  /** Una línea debajo la separa de las opciones siguientes. */
  hasSeparatorAfter?: boolean;
}

export interface MenuProps {
  /** El botón que abre el menú (acepta ref y props, p. ej. un IconButton). */
  trigger: ReactElement;
  items: readonly MenuItem[];
  /** Texto informativo encima de las opciones (p. ej. el nivel de zoom). */
  label?: string;
  /** Texto informativo debajo de las opciones (p. ej. la versión de la app). */
  footer?: string;
  align?: "start" | "center" | "end";
  /** Hacia dónde se abre si cabe (si no, Radix lo da la vuelta). */
  side?: "top" | "bottom";
}

/**
 * Capa invisible debajo de un menú abierto. El menú no es modal, así que
 * Radix deja pasar el toque de fuera que lo cierra: sin esta capa llegaría
 * al lienzo y dibujaría un punto (o pulsaría otro botón). Con ella, ese toque
 * solo cierra el menú.
 */
const MenuBackdrop = ({ isOpen }: { isOpen: boolean }) =>
  isOpen
    ? createPortal(
        <div className={styles.backdrop} aria-hidden="true" />,
        document.body
      )
    : null;

/**
 * Menú desplegable accesible: se abre con clic, Enter o flecha abajo; las
 * flechas recorren las opciones, se puede escribir la inicial de una opción y
 * Escape lo cierra devolviendo el foco al botón.
 *
 * No modal: así una opción puede abrir un diálogo sin que los dos se peleen
 * por el foco y los clics de la página. Por eso lleva `MenuBackdrop`.
 */
export function Menu({
  trigger,
  items,
  label,
  footer,
  align = "end",
  side = "bottom",
}: MenuProps) {
  const [isOpen, onOpenChange] = useCountingOnOpenChange();
  return (
    <DropdownMenu.Root modal={false} onOpenChange={onOpenChange}>
      <DropdownMenu.Trigger asChild>{trigger}</DropdownMenu.Trigger>
      <MenuBackdrop isOpen={isOpen} />
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          className={styles.content}
          align={align}
          side={side}
          sideOffset={6}
          collisionPadding={8}
        >
          {label && (
            <DropdownMenu.Label className={styles.label}>
              {label}
            </DropdownMenu.Label>
          )}
          {items.map((item) => (
            <Fragment key={item.label}>
              <DropdownMenu.Item
                className={styles.item}
                data-danger={item.isDanger || undefined}
                disabled={item.disabled}
                onSelect={(event) => {
                  if (item.shouldKeepOpen) event.preventDefault();
                  item.onSelect();
                }}
              >
                {item.icon && <item.icon aria-hidden="true" />}
                {item.label}
                {item.shortcut && (
                  // Solo a la vista: el nombre de la opción no lo incluye
                  // (los atajos están en la lista de atajos, tecla ?).
                  <span className={styles.shortcut} aria-hidden="true">
                    {item.shortcut}
                  </span>
                )}
              </DropdownMenu.Item>
              {item.hasSeparatorAfter && (
                <DropdownMenu.Separator className={styles.separator} />
              )}
            </Fragment>
          ))}
          {footer && (
            <>
              <DropdownMenu.Separator className={styles.separator} />
              <DropdownMenu.Label className={styles.label}>
                {footer}
              </DropdownMenu.Label>
            </>
          )}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}

export interface ChoiceMenuOption<T extends string> {
  value: T;
  label: string;
  icon?: IconComponent;
}

export interface ChoiceMenuProps<T extends string> {
  /** El botón que abre el menú (acepta ref y props, p. ej. un IconButton). */
  trigger: ReactElement;
  /** Nombre del grupo para el lector de pantalla (p. ej. "Forma"). */
  label: string;
  /** La opción elegida. */
  value: T;
  onChange: (value: T) => void;
  options: readonly ChoiceMenuOption<T>[];
  align?: "start" | "center" | "end";
}

/**
 * Menú para elegir UNA opción entre varias (p. ej. la figura del pincel de
 * formas): la elegida lleva una marca. Mismo aspecto y mismo manejo que
 * `Menu`; para el lector de pantalla es un grupo de radio.
 */
export function ChoiceMenu<T extends string>({
  trigger,
  label,
  value,
  onChange,
  options,
  align = "end",
}: ChoiceMenuProps<T>) {
  const [isOpen, onOpenChange] = useCountingOnOpenChange();
  return (
    <DropdownMenu.Root modal={false} onOpenChange={onOpenChange}>
      <DropdownMenu.Trigger asChild>{trigger}</DropdownMenu.Trigger>
      <MenuBackdrop isOpen={isOpen} />
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          className={styles.content}
          align={align}
          sideOffset={6}
          collisionPadding={8}
        >
          <DropdownMenu.RadioGroup
            aria-label={label}
            value={value}
            onValueChange={(next) => onChange(next as T)}
          >
            {options.map(
              ({ value: option, label: optionLabel, icon: Icon }) => (
                <DropdownMenu.RadioItem
                  key={option}
                  value={option}
                  className={styles.item}
                >
                  {/* Hueco fijo: los nombres quedan alineados con o sin marca. */}
                  <span className={styles.check}>
                    <DropdownMenu.ItemIndicator>
                      <Check aria-hidden="true" />
                    </DropdownMenu.ItemIndicator>
                  </span>
                  {Icon && <Icon aria-hidden="true" />}
                  {optionLabel}
                </DropdownMenu.RadioItem>
              )
            )}
          </DropdownMenu.RadioGroup>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
