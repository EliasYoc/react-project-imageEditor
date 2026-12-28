import { X } from "lucide-react";
import { Dialog } from "radix-ui";
import {
  useRef,
  type CSSProperties,
  type PointerEvent,
  type ReactNode,
} from "react";
import { DESKTOP_QUERY, useMediaQuery } from "../../../hooks/useMediaQuery";
import { useIsAdjusting } from "../adjusting";
import { IconButton, type IconComponent } from "../Button";
import { useCountOpenOverlay } from "../openOverlays";
import { useReturnFocus } from "../useReturnFocus";
import styles from "./Panel.module.css";
import { useOnlyOpenPanel } from "./useOnlyOpenPanel";

/** Arrastrar la hoja hacia abajo más de esto (en px) la cierra. */
const CLOSE_DISTANCE = 80;

export interface PanelProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  /**
   * Delante del título: el icono del botón que lo abre (solo a la vista; el
   * nombre del panel es el título).
   */
  icon?: IconComponent;
  description?: string;
  /** En la cabecera, entre el título y ✕ (p. ej. un icono de ayuda). */
  headerAction?: ReactNode;
  /**
   * En el móvil, la hoja se queda más baja y lo demás se desliza dentro: el
   * lienzo se ve encima mientras se edita (p. ej. una notificación).
   */
  isCompactSheet?: boolean;
  /**
   * En escritorio, un diálogo modal en el centro en vez del panel lateral:
   * para elegir algo y seguir (p. ej. qué insertar), no para dejarlo abierto.
   */
  isCentered?: boolean;
  /**
   * Un brillo de este color (de CSS, con la transparencia que lleve) en la
   * parte de arriba, que se apaga hacia abajo: dice de qué es el panel (p. ej.
   * el color de la notificación que se edita).
   */
  glowColor?: string;
  children: ReactNode;
}

/**
 * Panel de ajustes (pinceles, color, fondo, estilo del texto…):
 *
 * - **Móvil:** hoja inferior modal. El lienzo se oscurece un poco, el foco
 *   queda dentro y se cierra con ✕, Escape, tocando fuera o arrastrando la
 *   cabecera hacia abajo.
 * - **Escritorio:** panel lateral NO modal: el lienzo sigue a la vista y se
 *   puede seguir dibujando o elegir otro texto con el panel abierto. Se
 *   cierra con ✕ o Escape (tocar fuera no lo cierra: sería al dibujar).
 *   Solo hay uno a la vez: abrir otro cierra el anterior. Con `isCentered`,
 *   un diálogo modal en el centro, que no cierra el panel lateral abierto.
 *
 * Mientras se arrastra un ajuste que se ve en el lienzo (la opacidad o el
 * grano del fondo), desaparece para dejarlo ver entero: solo queda a la
 * vista el slider que se arrastra.
 *
 * Es un diálogo de Radix: tiene título accesible y devuelve el foco al botón
 * que lo abrió. Las animaciones son de entrada y salida (CSS), y si no hay
 * animación (p. ej. "reducir movimiento") se cierra igual: antes la hoja
 * dependía de `transitionend` y se podía quedar abierta.
 */
export function Panel({
  open,
  onOpenChange,
  title,
  icon: Icon,
  description,
  headerAction,
  isCompactSheet = false,
  isCentered = false,
  glowColor,
  children,
}: PanelProps) {
  const isDesktop = useMediaQuery(DESKTOP_QUERY);
  const isSide = isDesktop && !isCentered;
  const isAdjusting = useIsAdjusting();
  const returnFocus = useReturnFocus();
  useCountOpenOverlay(open);
  // En el móvil no: una hoja se puede abrir encima de otra (p. ej. un color).
  useOnlyOpenPanel(isSide && open, () => onOpenChange(false));
  const contentRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ startY: number; pointerId: number } | null>(null);

  const setDragOffset = (offset: number) => {
    const content = contentRef.current;
    if (content) content.style.translate = offset ? `0 ${offset}px` : "";
  };

  const onDragStart = (event: PointerEvent<HTMLDivElement>) => {
    if (isDesktop || event.button !== 0) return;
    const target = event.target as HTMLElement;
    // Desde el asa o el título; los botones de la cabecera hacen lo suyo.
    if (target.closest("button")) return;
    // Lo que abre un botón de la cabecera (un menú, «¿Restablecer…?») está en
    // otra parte de la página, pero React le pasa sus eventos: no arrastran.
    if (!event.currentTarget.contains(target)) return;
    dragRef.current = { startY: event.clientY, pointerId: event.pointerId };
    event.currentTarget.setPointerCapture?.(event.pointerId);
  };

  const onDragMove = (event: PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    setDragOffset(Math.max(0, event.clientY - drag.startY));
  };

  const onDragEnd = (event: PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    dragRef.current = null;
    if (event.clientY - drag.startY > CLOSE_DISTANCE) onOpenChange(false);
    else setDragOffset(0);
  };

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange} modal={!isSide}>
      <Dialog.Portal>
        {!isSide && (
          <Dialog.Overlay
            className={styles.overlay}
            data-dark={isDesktop || undefined}
            data-adjusting={isAdjusting || undefined}
            // Transparente, tampoco recibe el puntero: lo que se ajusta puede
            // estar en el lienzo (la línea de Comparar de los filtros). Va en
            // `style` porque Radix le pone ahí `pointer-events: auto`.
            style={isAdjusting ? { pointerEvents: "none" } : undefined}
          />
        )}
        <Dialog.Content
          ref={contentRef}
          className={
            isSide ? styles.side : isDesktop ? styles.center : styles.sheet
          }
          data-adjusting={isAdjusting || undefined}
          data-compact={(!isDesktop && isCompactSheet) || undefined}
          data-glow={glowColor ? "" : undefined}
          style={
            glowColor
              ? ({ "--panel-glow": glowColor } as CSSProperties)
              : undefined
          }
          // Sin descripción no se enlaza ninguna (Radix avisaría).
          {...(!description && { "aria-describedby": undefined })}
          {...returnFocus}
          onOpenAutoFocus={(event) => {
            returnFocus.onOpenAutoFocus();
            // El foco va al panel, no al primer botón (✕): el lector anuncia
            // el título y no salta el tooltip de "Cerrar". Tab sigue dentro.
            event.preventDefault();
            contentRef.current?.focus({ preventScroll: true });
          }}
          onInteractOutside={
            isSide ? (event) => event.preventDefault() : undefined
          }
          // Mientras se cierra aún se puede tocar: que un doble toque no se lleve
          // el foco a un botón que está a punto de desaparecer.
          onMouseDown={open ? undefined : (event) => event.preventDefault()}
        >
          <div
            className={styles.header}
            onPointerDown={onDragStart}
            onPointerMove={onDragMove}
            onPointerUp={onDragEnd}
            onPointerCancel={() => {
              dragRef.current = null;
              setDragOffset(0);
            }}
          >
            {!isDesktop && (
              <span className={styles.handle} aria-hidden="true" />
            )}
            <Dialog.Title className={styles.title}>
              {Icon && <Icon aria-hidden="true" />}
              {title}
            </Dialog.Title>
            {headerAction}
            <Dialog.Close asChild>
              <IconButton icon={X} aria-label="Cerrar" shortcut="Esc" />
            </Dialog.Close>
          </div>
          {description && (
            <Dialog.Description className={styles.description}>
              {description}
            </Dialog.Description>
          )}
          <div className={styles.body}>{children}</div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
