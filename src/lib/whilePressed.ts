/**
 * Llama a `onFirstPress` cuando se aprieta `element` (con un dedo, el ratón o
 * un lápiz) y a lo que devuelve cuando ya no queda ninguno apretado. Varios
 * dedos a la vez cuentan como una sola vez.
 *
 * Soltar se escucha en la ventana: el puntero se puede soltar fuera de
 * `element`. Devuelve la función para dejar de escuchar; si en ese momento
 * hay algo apretado, también lo da por soltado.
 */
export const whilePressed = (
  element: HTMLElement,
  onFirstPress: () => () => void
) => {
  const pressedPointers = new Set<number>();
  let onLastRelease: (() => void) | null = null;

  const onPointerDown = (event: PointerEvent) => {
    pressedPointers.add(event.pointerId);
    if (!onLastRelease) onLastRelease = onFirstPress();
  };
  const onPointerUp = (event: PointerEvent) => {
    if (!pressedPointers.delete(event.pointerId)) return;
    if (pressedPointers.size > 0 || !onLastRelease) return;
    onLastRelease();
    onLastRelease = null;
  };

  element.addEventListener("pointerdown", onPointerDown);
  window.addEventListener("pointerup", onPointerUp);
  window.addEventListener("pointercancel", onPointerUp);
  return () => {
    element.removeEventListener("pointerdown", onPointerDown);
    window.removeEventListener("pointerup", onPointerUp);
    window.removeEventListener("pointercancel", onPointerUp);
    onLastRelease?.();
  };
};
