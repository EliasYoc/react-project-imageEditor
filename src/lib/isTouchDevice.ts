/**
 * Dispositivo táctil: el dedo es su puntero principal (un móvil o una
 * tableta). Un portátil con pantalla táctil no cuenta: su puntero principal
 * es el trackpad.
 */
export const TOUCH_QUERY = "(pointer: coarse)";

export const isTouchDevice = () =>
  typeof window.matchMedia === "function" &&
  window.matchMedia(TOUCH_QUERY).matches;
