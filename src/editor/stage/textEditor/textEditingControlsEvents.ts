import type { MouseEvent, SyntheticEvent } from "react";
import { getActivity } from "../../hooks/useActivity";

/**
 * Los eventos (nativos) que pasaron por los controles del texto
 * (`TextEditingControls`). Se marcan desde React: así cuentan también los de
 * lo que esos controles abren en un portal (el panel de la fuente, el
 * selector de color), que en el DOM quedan fuera de ellos.
 */
const controlEvents = new WeakSet<Event>();

export const markTextEditingControlsEvent = (event: SyntheticEvent) => {
  controlEvents.add(event.nativeEvent);
};

/** El evento vino de los controles del texto o de lo que abren. */
export const isTextEditingControlsEvent = (event: Event) =>
  controlEvents.has(event);

/**
 * Mientras se escribe, pulsar uno de los botones no le quita el foco al
 * editor: se sigue escribiendo, y en el móvil no se cierra el teclado. Solo
 * los botones: lo que abren (un panel, el selector de color) sí necesita el
 * foco para sus campos.
 */
export const keepTextEditorFocus = (event: MouseEvent<HTMLElement>) => {
  const isOnButtons =
    event.target instanceof Node && event.currentTarget.contains(event.target);
  if (getActivity().isWriting && isOnButtons) event.preventDefault();
};
