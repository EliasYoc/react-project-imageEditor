import { Check, TriangleAlert } from "lucide-react";
import { DropdownMenu } from "radix-ui";
import {
  Fragment,
  useId,
  useRef,
  type ReactElement,
  type ReactNode,
} from "react";
import { classNames } from "../../../lib/classNames";
import type { IconComponent } from "../Button/IconButton";
import { useCountingOnOpenChange } from "../openOverlays";
import { OverlayBackdrop } from "../OverlayBackdrop";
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
  /** Se activa y se desactiva: activada, lleva una marca. */
  isChecked?: boolean;
  /** Lo que se despliega debajo de la opción (p. ej. `MenuSegments`). */
  details?: ReactNode;
}

export interface MenuNotice {
  title: string;
  text: string;
}

export interface MenuProps {
  /** El botón que abre el menú (acepta ref y props, p. ej. un IconButton). */
  trigger: ReactElement;
  items: readonly MenuItem[];
  /** Texto informativo encima de las opciones (p. ej. el nivel de zoom). */
  label?: string;
  /** Texto informativo debajo de las opciones (p. ej. la versión de la app). */
  footer?: string;
  /** Aviso en ámbar encima del menú, en su propia caja y del mismo ancho. */
  notice?: MenuNotice;
  align?: "start" | "center" | "end";
  /** Hacia dónde se abre si cabe (si no, Radix lo da la vuelta). */
  side?: "top" | "bottom";
}

/**
 * Menú desplegable accesible: se abre con clic, Enter o flecha abajo; las
 * flechas recorren las opciones, se puede escribir la inicial de una opción y
 * Escape lo cierra devolviendo el foco al botón.
 *
 * No modal: así una opción puede abrir un diálogo sin que los dos se peleen
 * por el foco y los clics de la página. Por eso lleva `OverlayBackdrop`.
 */
export function Menu({
  trigger,
  items,
  label,
  footer,
  notice,
  align = "end",
  side = "bottom",
}: MenuProps) {
  const [isOpen, onOpenChange] = useCountingOnOpenChange();
  const noticeId = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);

  const selectItem = (event: Event, item: MenuItem) => {
    if (item.shouldKeepOpen) {
      event.preventDefault();
    } else {
      // Antes de `onSelect`: si abre un diálogo o un panel, al cerrarse
      // devolverá el foco aquí. Radix lo hace después de quitar el menú, y
      // para entonces el diálogo ya guardó la opción, que desaparece.
      triggerRef.current?.focus();
    }
    item.onSelect();
  };

  return (
    <DropdownMenu.Root modal={false} onOpenChange={onOpenChange}>
      <DropdownMenu.Trigger ref={triggerRef} asChild>
        {trigger}
      </DropdownMenu.Trigger>
      <OverlayBackdrop isOpen={isOpen} />
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          className={styles.content}
          align={align}
          side={side}
          sideOffset={6}
          collisionPadding={8}
          aria-describedby={notice && noticeId}
        >
          {notice && (
            <div id={noticeId} className={styles.notice}>
              <strong className={styles.noticeTitle}>
                <TriangleAlert aria-hidden="true" />
                {notice.title}
              </strong>{" "}
              <span>{notice.text}</span>
            </div>
          )}
          {/* Siempre hay caja, también sin aviso: si este se va con el menú
              abierto, las opciones no se vuelven a montar ni pierden el foco. */}
          <div className={styles.box}>
            {label && (
              <DropdownMenu.Label className={styles.label}>
                {label}
              </DropdownMenu.Label>
            )}
            {items.map((item) => (
              <Fragment key={item.label}>
                <MenuOption
                  item={item}
                  onSelect={(event) => selectItem(event, item)}
                />
                {item.details}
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
          </div>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}

/** Una opción de `Menu`: normal o, con `isChecked`, de activar y desactivar. */
const MenuOption = ({
  item,
  onSelect,
}: {
  item: MenuItem;
  onSelect: (event: Event) => void;
}) => {
  const props = {
    className: styles.item,
    "data-danger": item.isDanger || undefined,
    disabled: item.disabled,
    onSelect,
  };
  const content = (
    <>
      {item.icon && <item.icon aria-hidden="true" />}
      {item.label}
      {item.isChecked && <Check aria-hidden="true" />}
      {item.shortcut && (
        // Solo a la vista: el nombre de la opción no lo incluye
        // (los atajos están en la lista de atajos, tecla ?).
        <span className={styles.shortcut} aria-hidden="true">
          {item.shortcut}
        </span>
      )}
    </>
  );
  return item.isChecked === undefined ? (
    <DropdownMenu.Item {...props}>{content}</DropdownMenu.Item>
  ) : (
    <DropdownMenu.CheckboxItem {...props} checked={item.isChecked}>
      {content}
    </DropdownMenu.CheckboxItem>
  );
};

export interface MenuSegmentsProps<T extends string> {
  /** Nombre del grupo para el lector de pantalla. */
  label: string;
  /** La opción elegida. */
  value: T;
  onChange: (value: T) => void;
  items: readonly { value: T; label: string }[];
}

/**
 * Opciones excluyentes dentro de un `Menu`, con el aspecto de `Segmented`
 * (en los `details` de una opción). Son opciones del menú, y no un
 * `Segmented`, porque en un menú de Radix el teclado solo llega a ellas.
 * Elegir una no lo cierra: se puede probar otra.
 */
export function MenuSegments<T extends string>({
  label,
  value,
  onChange,
  items,
}: MenuSegmentsProps<T>) {
  return (
    <DropdownMenu.RadioGroup
      aria-label={label}
      value={value}
      onValueChange={(next) => onChange(next as T)}
      className={styles.segments}
    >
      {items.map((item) => (
        <DropdownMenu.RadioItem
          key={item.value}
          value={item.value}
          className={styles.segment}
          onSelect={(event) => event.preventDefault()}
        >
          {item.label}
        </DropdownMenu.RadioItem>
      ))}
    </DropdownMenu.RadioGroup>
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
      <OverlayBackdrop isOpen={isOpen} />
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          className={classNames(styles.content, styles.box)}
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
