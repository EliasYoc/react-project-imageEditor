import { useEffect } from "react";
import { viewStore } from "./viewStore";

/**
 * Mientras se ve la hoja del panel que contiene `element` (en el móvil), el
 * documento se ajusta encima de ella en vez de quedar tapado. Al cerrarla,
 * vuelve a como estaba. Sin `element` (en el escritorio) no hace nada.
 */
export const useSheetInset = (element: HTMLElement | null) => {
  useEffect(() => {
    const sheet = element?.closest<HTMLElement>('[role="dialog"]');
    if (!sheet) return;
    const { setSheetHeight } = viewStore.getState();
    // `offsetHeight` no cuenta el desplazamiento de la animación de entrada.
    const update = () => setSheetHeight(sheet.offsetHeight);
    const observer = new ResizeObserver(update);
    observer.observe(sheet);
    update();
    return () => {
      observer.disconnect();
      setSheetHeight(0);
    };
  }, [element]);
};
