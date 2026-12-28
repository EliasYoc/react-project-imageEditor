import { isTouchDevice } from "./isTouchDevice";

/**
 * Llama a `onLeave` cuando el usuario deja la página (se va a otra pestaña,
 * minimiza el navegador o enfoca otra ventana) y a lo que devuelva cuando
 * vuelve. Devuelve cómo dejar de escuchar; si en ese momento está fuera,
 * también cuenta como volver.
 *
 * En una pantalla táctil solo cuenta que la página no se vea: en el iPhone,
 * fuera de Safari, el navegador no informa bien del foco, y podría no avisar
 * de que se volvió.
 */
export const whilePageAway = (onLeave: () => () => void) => {
  let onReturn: (() => void) | null = null;
  let hasLostFocus = false;

  const update = () => {
    const isAway = document.hidden || hasLostFocus;
    if (isAway && !onReturn) {
      onReturn = onLeave();
    } else if (!isAway && onReturn) {
      onReturn();
      onReturn = null;
    }
  };
  const onBlur = () => {
    hasLostFocus = !isTouchDevice();
    update();
  };
  const onFocus = () => {
    hasLostFocus = false;
    update();
  };

  update();
  document.addEventListener("visibilitychange", update);
  window.addEventListener("blur", onBlur);
  window.addEventListener("focus", onFocus);
  return () => {
    document.removeEventListener("visibilitychange", update);
    window.removeEventListener("blur", onBlur);
    window.removeEventListener("focus", onFocus);
    onReturn?.();
  };
};
