interface MergeStore {
  getState: () => { endMerge: () => void };
}

/** Lo que termina un gesto sobre un control. */
const GESTURE_END_EVENTS = ["pointerup", "pointercancel", "focusout"] as const;

/**
 * Los cambios seguidos con la misma clave (`mergeKey`) son un solo paso del
 * historial mientras dura el gesto que los hace. El paso se cierra al soltar
 * el puntero o cuando el foco sale del control. Así:
 * - dos arrastres seguidos del mismo slider son dos pasos;
 * - las flechas pulsadas mientras un control tiene el foco, o lo que se
 *   escribe en un campo, siguen siendo un solo paso.
 *
 * Se escucha en la fase de burbuja de `window`: los controles ya hicieron su
 * último cambio cuando llega el evento. Devuelve cómo dejar de escuchar.
 */
export const endMergeOnRelease = (
  store: MergeStore,
  target: Window = window
) => {
  const endMerge = () => store.getState().endMerge();
  for (const type of GESTURE_END_EVENTS) {
    target.addEventListener(type, endMerge);
  }
  return () => {
    for (const type of GESTURE_END_EVENTS) {
      target.removeEventListener(type, endMerge);
    }
  };
};
