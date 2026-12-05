import { useStore } from "zustand";
import { createStore } from "zustand/vanilla";

/** Dónde está la línea al empezar: en el centro de la foto. */
const CENTERED = 0.5;

/**
 * Comparar un filtro con la foto original: si se compara y dónde está la
 * línea, en proporción del ancho del documento (0 es el borde izquierdo y 1,
 * el derecho). A la izquierda de la línea se ve la foto sin el filtro.
 *
 * Es estado de la vista, como `viewStore`: no va en el documento ni en el
 * historial, y no se exporta.
 */
export interface ComparisonState {
  isComparing: boolean;
  split: number;
}

export const comparisonStore = createStore<ComparisonState>()(() => ({
  isComparing: false,
  split: CENTERED,
}));

export const useComparisonStore = <T>(
  selector: (state: ComparisonState) => T
): T => useStore(comparisonStore, selector);

export const setComparing = (isComparing: boolean) =>
  comparisonStore.setState({ isComparing });

/** Mueve la línea; fuera de la foto se queda en su borde. */
export const moveComparisonLine = (split: number) =>
  comparisonStore.setState({ split: Math.min(1, Math.max(0, split)) });

/** Deja de comparar y vuelve a poner la línea en el centro. */
export const resetComparison = () =>
  comparisonStore.setState({ isComparing: false, split: CENTERED });
