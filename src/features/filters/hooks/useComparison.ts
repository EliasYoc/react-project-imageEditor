import { useEffect } from "react";
import { setAdjusting } from "../../../components/ui/adjusting";
import {
  setComparing,
  useComparisonStore,
} from "../../../editor/stage/comparisonStore";
import { DESKTOP_QUERY, useMediaQuery } from "../../../hooks/useMediaQuery";

/**
 * Comparar el filtro con la foto original, desde la pestaña Filtros.
 *
 * - Termina al salir de la pestaña o al cerrar el panel.
 * - En el móvil, la hoja tapa casi toda la foto: mientras se compara, se
 *   aparta como al arrastrar un ajuste y solo queda a la vista el botón
 *   Comparar (`isPanelAside`; ver `Panel`).
 */
export const useComparison = () => {
  const isComparing = useComparisonStore((state) => state.isComparing);
  const isDesktop = useMediaQuery(DESKTOP_QUERY);
  const isPanelAside = isComparing && !isDesktop;

  useEffect(function stopComparingOnLeave() {
    return () => setComparing(false);
  }, []);

  useEffect(
    function putPanelAside() {
      if (!isPanelAside) return;
      setAdjusting(true);
      return () => setAdjusting(false);
    },
    [isPanelAside]
  );

  return {
    isComparing,
    isPanelAside,
    toggleComparing: () => setComparing(!isComparing),
  };
};
