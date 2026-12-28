import { useEffect, useEffectEvent } from "react";

/** Cierra el panel lateral que está abierto (null = no hay ninguno). */
let closeOpenPanel: (() => void) | null = null;

/**
 * Solo un panel lateral abierto a la vez: al abrirse este, cierra el otro.
 *
 * Todos van en el mismo sitio de la pantalla. Con varios abiertos, pedir uno
 * que ya lo estaba no hacía nada a la vista: seguía tapado por el último.
 */
export const useOnlyOpenPanel = (isOpen: boolean, onClose: () => void) => {
  const close = useEffectEvent(onClose);
  useEffect(() => {
    if (!isOpen) return;
    const closeThis = () => close();
    const closePrevious = closeOpenPanel;
    closeOpenPanel = closeThis;
    closePrevious?.();
    return () => {
      if (closeOpenPanel === closeThis) closeOpenPanel = null;
    };
  }, [isOpen]);
};
