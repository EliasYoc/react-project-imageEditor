import { useLayoutEffect, useRef } from "react";
import { createPortal } from "react-dom";
import styles from "./OverlayBackdrop.module.css";

export interface OverlayBackdropProps {
  isOpen: boolean;
  /**
   * Un elemento que se sigue pudiendo tocar a través de la capa: la parada a
   * la que apunta un globo de color, que se arrastra con el globo abierto.
   */
  hole?: HTMLElement | null;
}

/**
 * Capa invisible debajo de un menú o un globo abierto que no es modal. Radix
 * deja pasar el toque de fuera que lo cierra: sin esta capa llegaría al
 * lienzo y dibujaría un punto (o pulsaría otro botón). Con ella, ese toque
 * solo lo cierra.
 */
export function OverlayBackdrop({ isOpen, hole }: OverlayBackdropProps) {
  const ref = useRef<HTMLDivElement>(null);

  // En cada render: el elemento se mueve al arrastrarlo, y eso vuelve a
  // pintar el globo que lo usa. El navegador respeta el recorte al decidir
  // qué se toca, así que el hueco deja pasar el toque.
  useLayoutEffect(() => {
    const backdrop = ref.current;
    if (!backdrop || !hole) return;
    const cutHole = () => {
      const { left, top, right, bottom } = hole.getBoundingClientRect();
      backdrop.style.clipPath =
        `polygon(evenodd, 0 0, 100% 0, 100% 100%, 0 100%, 0 0, ` +
        `${left}px ${top}px, ${right}px ${top}px, ${right}px ${bottom}px, ` +
        `${left}px ${bottom}px, ${left}px ${top}px)`;
    };
    cutHole();
    window.addEventListener("resize", cutHole);
    return () => window.removeEventListener("resize", cutHole);
  });

  if (!isOpen) return null;
  return createPortal(
    <div ref={ref} className={styles.backdrop} aria-hidden="true" />,
    document.body
  );
}
