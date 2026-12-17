import { useLayoutEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { classNames } from "../../../lib/classNames";
import { useIsAdjusting } from "../adjusting";
import styles from "./OverlayBackdrop.module.css";

export interface OverlayBackdropProps {
  isOpen: boolean;
  /**
   * Un elemento que se sigue pudiendo tocar a través de la capa: la parada a
   * la que apunta un globo de color, que se arrastra con el globo abierto.
   */
  hole?: HTMLElement | null;
  /**
   * Oscurece un poco lo de detrás, como el fondo de las hojas del móvil (los
   * selectores de color de los paneles). Sin esto, la capa es invisible (los
   * menús). El hueco (`hole`) queda sin oscurecer.
   */
  isDimmed?: boolean;
}

/** Radio de las esquinas del hueco (--radius-sm), como un resaltado. */
const HOLE_RADIUS = 8;

/**
 * Recorte de la capa: toda ella menos un rectángulo de esquinas redondeadas
 * (`hole`, en píxeles de la ventana). El radio no pasa de la mitad del lado
 * más corto: una parada pequeña sigue siendo redonda, no una lágrima.
 */
const clipPathWithHole = (width: number, height: number, hole: DOMRect) => {
  const { left, top, right, bottom } = hole;
  const radius = Math.min(HOLE_RADIUS, hole.width / 2, hole.height / 2);
  const corner = (x: number, y: number) =>
    `A ${radius} ${radius} 0 0 1 ${x} ${y}`;
  const outside = `M 0 0 H ${width} V ${height} H 0 Z`;
  const inside =
    `M ${left + radius} ${top} H ${right - radius} ${corner(right, top + radius)} ` +
    `V ${bottom - radius} ${corner(right - radius, bottom)} ` +
    `H ${left + radius} ${corner(left, bottom - radius)} ` +
    `V ${top + radius} ${corner(left + radius, top)} Z`;
  return `path(evenodd, "${outside} ${inside}")`;
};

/**
 * Capa debajo de un menú o un globo abierto que no es modal. Radix deja pasar
 * el toque de fuera que lo cierra: sin esta capa llegaría al lienzo y
 * dibujaría un punto (o pulsaría otro botón). Con ella, ese toque solo lo
 * cierra.
 */
export function OverlayBackdrop({
  isOpen,
  hole,
  isDimmed = false,
}: OverlayBackdropProps) {
  const ref = useRef<HTMLDivElement>(null);
  const isAdjusting = useIsAdjusting();

  // En cada render: el elemento se mueve al arrastrarlo, y eso vuelve a
  // pintar el globo que lo usa. El navegador respeta el recorte al decidir
  // qué se toca, así que el hueco deja pasar el toque.
  useLayoutEffect(() => {
    const backdrop = ref.current;
    if (!backdrop || !hole) return;
    const cutHole = () => {
      backdrop.style.clipPath = clipPathWithHole(
        backdrop.clientWidth,
        backdrop.clientHeight,
        hole.getBoundingClientRect()
      );
    };
    cutHole();
    window.addEventListener("resize", cutHole);
    return () => window.removeEventListener("resize", cutHole);
  });

  if (!isOpen) return null;
  return createPortal(
    <div
      ref={ref}
      className={classNames(styles.backdrop, isDimmed && styles.dimmed)}
      data-adjusting={(isDimmed && isAdjusting) || undefined}
      aria-hidden="true"
    />,
    document.body
  );
}
