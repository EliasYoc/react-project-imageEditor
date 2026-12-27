import { createLucideIcon } from "lucide-react";

/** El panel del texto, y el engranaje de la barra que lo abre. */
export const TEXT_PANEL_LABEL = "Fuente y estilo";

/**
 * Si la barra muestra también, al principio, el botón con el nombre de la
 * fuente (`FontButton`), que abre el mismo panel que el engranaje. El dueño
 * lo quiso guardar oculto: para volver a verlo, basta con `true`.
 */
export const IS_FONT_BUTTON_SHOWN: boolean = false;

/**
 * Pantalla tan estrecha (480 px) que, con el nombre de la fuente y un texto con
 * degradado, no caben la barra y «Agregar texto»: el botón de la fuente se
 * queda con «Aa».
 */
export const NARROW_TOOLBAR_QUERY = "(max-width: 30rem)";

/** Botón de la barra que agrega otro texto, como «Texto» de la cabecera. */
export const ADD_TEXT_LABEL = "Agregar texto";

/**
 * Agregar texto: la «T» de «Texto» con un «+» (lucide no tiene una). No es el
 * «+» solo para no confundirlo con «Insertar», en la cabecera.
 */
export const AddTextIcon = createLucideIcon("text-plus", [
  ["path", { d: "M3 6V4a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v2", key: "bar" }],
  ["path", { d: "M10 3v14", key: "stem" }],
  ["path", { d: "M7.5 17h5", key: "foot" }],
  ["path", { d: "M19 14v6", key: "plus-vertical" }],
  ["path", { d: "M16 17h6", key: "plus-horizontal" }],
]);
