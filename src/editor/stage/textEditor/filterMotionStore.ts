import { create } from "zustand";

/**
 * El filtro del texto que se está escribiendo se mueve. Está quieto para no
 * frenar la escritura ni estorbar al leer; se mueve mientras se elige, con la
 * fila «Filtros» abierta (es de `features/text`, y pasa por aquí para que el
 * editor no dependa de ella).
 */
const useFilterMotionStore = create<{ isMoving: boolean }>(() => ({
  isMoving: false,
}));

export const useIsFilterMoving = () =>
  useFilterMotionStore((state) => state.isMoving);

/** Mueve el filtro mientras se escribe. Devuelve cómo dejarlo quieto otra vez. */
export const keepFilterMoving = () => {
  useFilterMotionStore.setState({ isMoving: true });
  return () => useFilterMotionStore.setState({ isMoving: false });
};
