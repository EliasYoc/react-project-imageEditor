/**
 * Impide que el pellizco amplíe la página (el zoom visual, que no cambia el %
 * del navegador). El zoom del navegador (Ctrl + / Ctrl −, Ctrl + rueda) y el
 * del lienzo siguen funcionando.
 *
 * - En pantallas táctiles ya lo impide `touch-action: none` del `body`.
 * - En Chrome y Edge, el pellizco del trackpad llega como una rueda con
 *   `ctrlKey`, aunque nadie pulse Ctrl. Se distingue de Ctrl + rueda mirando
 *   si la tecla Control está pulsada de verdad.
 * - En Safari llega como `gesturestart` / `gesturechange`.
 *
 * Devuelve una función que quita los listeners.
 */
export const blockPinchZoom = (target: Window = window): (() => void) => {
  let isControlPressed = false;

  const trackControlKey = (event: KeyboardEvent) => {
    isControlPressed = event.ctrlKey;
  };
  // Si se suelta Ctrl con la ventana sin foco, no llega el keyup.
  const forgetControlKey = () => {
    isControlPressed = false;
  };
  const preventTrackpadPinch = (event: WheelEvent) => {
    if (event.ctrlKey && !isControlPressed) event.preventDefault();
  };
  const preventSafariGesture = (event: Event) => event.preventDefault();

  const listeners: [string, EventListener, AddEventListenerOptions?][] = [
    ["keydown", trackControlKey as EventListener, { capture: true }],
    ["keyup", trackControlKey as EventListener, { capture: true }],
    ["blur", forgetControlKey],
    ["wheel", preventTrackpadPinch as EventListener, { passive: false }],
    ["gesturestart", preventSafariGesture],
    ["gesturechange", preventSafariGesture],
  ];
  for (const [type, listener, options] of listeners)
    target.addEventListener(type, listener, options);

  return () => {
    for (const [type, listener, options] of listeners)
      target.removeEventListener(type, listener, options);
  };
};
