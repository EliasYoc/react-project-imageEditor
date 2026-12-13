/**
 * Los toques sobre el fondo que, en modo Texto, quitaron la selección. Quitarla
 * pasa a Dibujar (ver `selectElement` en el store), y React vuelve a poner los
 * listeners de `useStageInput`, ya con permiso para dibujar, antes de que ese
 * mismo evento llegue a ellos. Sin esta marca, el toque empezaría un trazo y
 * dejaría un punto.
 */
const deselectingEvents = new WeakSet<Event>();

export const markDeselectingEvent = (event: Event) => {
  deselectingEvents.add(event);
};

/** El evento quitó la selección: no empieza un trazo. */
export const isDeselectingEvent = (event: Event) =>
  deselectingEvents.has(event);
