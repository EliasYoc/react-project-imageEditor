import { useEffect, useState } from "react";
import { createStore } from "zustand/vanilla";

/**
 * Cuántas capas de la interfaz hay abiertas encima de la app: diálogos,
 * paneles, menús y globos. Las cuentan los componentes de `components/ui`
 * mientras se ven. Los tooltips y los avisos no cuentan: salen solos o al
 * pasar el ratón.
 */
export const openOverlaysStore = createStore<{ count: number }>()(() => ({
  count: 0,
}));

const addToCount = (step: number) =>
  openOverlaysStore.setState(({ count }) => ({ count: count + step }));

/** Cuenta la capa como abierta mientras `isOpen` sea true y esté montada. */
export const useCountOpenOverlay = (isOpen: boolean) => {
  useEffect(() => {
    if (!isOpen) return;
    addToCount(1);
    return () => addToCount(-1);
  }, [isOpen]);
};

/**
 * Para una capa que se abre y se cierra sola (un menú de Radix sin `open`):
 * devuelve si está abierta y el `onOpenChange` que hay que darle para que se
 * cuente.
 */
export const useCountingOnOpenChange = () => {
  const [isOpen, setIsOpen] = useState(false);
  useCountOpenOverlay(isOpen);
  return [isOpen, setIsOpen] as const;
};

/**
 * Llama a `onFirstOpen` al abrirse una capa con todas cerradas (o ya, si hay
 * alguna abierta), y a lo que devuelva al cerrarse la última. No renderiza
 * nada. Devuelve cómo dejar de escuchar (y cierra lo abierto).
 */
export const whileAnyOverlayOpen = (onFirstOpen: () => () => void) => {
  let onLastClose: (() => void) | null = null;
  const update = ({ count }: { count: number }) => {
    if (count > 0 && !onLastClose) {
      onLastClose = onFirstOpen();
    } else if (count === 0 && onLastClose) {
      onLastClose();
      onLastClose = null;
    }
  };
  update(openOverlaysStore.getState());
  const unsubscribe = openOverlaysStore.subscribe(update);
  return () => {
    unsubscribe();
    onLastClose?.();
  };
};
