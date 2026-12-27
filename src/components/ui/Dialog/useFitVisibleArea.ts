import { useLayoutEffect, useRef, type CSSProperties } from "react";
import { useVisualViewport } from "../../../hooks/useVisualViewport";

/**
 * Mantiene un diálogo en la parte de la ventana que se ve: con el teclado del
 * móvil abierto, encima de él. Safari no lo resuelve solo: no encoge la
 * página, y mueve la vista para enseñar el campo una sola vez, a veces antes
 * de que el teclado llegue a su altura final (`_zoomToFocusRect`, en
 * `WKWebViewIOS.mm` de WebKit).
 *
 * Devuelve el `ref` y el `style` del diálogo; el CSS usa sus dos variables.
 */
export const useFitVisibleArea = () => {
  const ref = useRef<HTMLDivElement>(null);
  const { top, bottom } = useVisualViewport();
  const height = bottom - top;

  useLayoutEffect(
    function keepFocusedFieldInView() {
      const dialog = ref.current;
      const field = document.activeElement;
      if (!dialog || !field || !dialog.contains(field)) return;
      // Si el diálogo no cabe entero, se desplaza por dentro. A mano:
      // `scrollIntoView` movería también la página.
      dialog.scrollTop += centerY(field) - centerY(dialog);
    },
    [height]
  );

  const style: CSSProperties & Record<`--${string}`, string> = {
    "--visible-top": `${top}px`,
    "--visible-height": `${height}px`,
  };
  return { ref, style };
};

const centerY = (element: Element) => {
  const { top, height } = element.getBoundingClientRect();
  return top + height / 2;
};
