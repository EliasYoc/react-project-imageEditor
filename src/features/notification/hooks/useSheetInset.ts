import { useEffect } from "react";
import { viewStore } from "../../../editor/stage/viewStore";

/**
 * Mientras se ve la hoja del panel que contiene `element` (en el móvil), el
 * documento se ajusta encima de ella en vez de quedar tapado. Al cerrarla,
 * vuelve a ocupar la pantalla. Sin `element` (en el escritorio) no hace nada.
 */
export const useSheetInset = (element: HTMLElement | null) => {
  useEffect(() => {
    const sheet = element?.closest<HTMLElement>('[role="dialog"]');
    if (!sheet) return;
    const bottomBefore = viewStore.getState().insets.bottom;
    const setBottom = (bottom: number) => {
      const { insets, setInsets } = viewStore.getState();
      if (insets.bottom !== bottom) setInsets({ ...insets, bottom });
    };
    // `offsetHeight` no cuenta el desplazamiento de la animación de entrada.
    const observer = new ResizeObserver(() => setBottom(sheet.offsetHeight));
    observer.observe(sheet);
    setBottom(sheet.offsetHeight);
    return () => {
      observer.disconnect();
      setBottom(bottomBefore);
    };
  }, [element]);
};
