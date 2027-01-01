import { useEffect, type RefObject } from "react";

const keepTouch = (event: TouchEvent) => {
  // Si no se puede cancelar, el navegador ya se quedó con el gesto.
  if (event.cancelable) event.preventDefault();
};

/**
 * En iOS, deslizar el dedo desde un lado de la pantalla pasa a la página
 * anterior o a la siguiente, y las asas de la tira están justo ahí. Ni
 * `touch-action` ni `setPointerCapture` lo evitan: solo cancelar el
 * `touchstart` del elemento (desde iOS 13.4). Los `pointer events` siguen
 * llegando; lo que no llega es el clic, que la tira no usa.
 *
 * Va con `addEventListener` porque React escucha `touchstart` como pasivo, y
 * así no se puede cancelar.
 */
export const useBlockBackSwipe = (ref: RefObject<HTMLElement | null>) => {
  useEffect(
    function keepTouchesFromNavigating() {
      const element = ref.current;
      if (!element) return;
      element.addEventListener("touchstart", keepTouch, { passive: false });
      return () => element.removeEventListener("touchstart", keepTouch);
    },
    [ref]
  );
};
