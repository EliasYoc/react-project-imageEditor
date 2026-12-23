/*
 * Las medidas fijas de la notificación, en «unidades de notificación»: quien
 * la pinta las escala al tamaño que quiera. La caja abierta mide siempre
 * `TOAST_WIDTH` de ancho; la cápsula del título, lo que su texto (ver
 * `toastLayout`).
 */

export const TOAST_WIDTH = 250;
export const PILL_HEIGHT = 34;
/** Margen de la caja de la descripción. */
export const BODY_PADDING = 14;
export const LINE_HEIGHT = 18;
/** Cuántas líneas de descripción caben; la última acaba en «…» si sobra. */
export const MAX_LINES = 3;
/** Margen izquierdo de la cápsula hasta el icono. */
export const PILL_PADDING_START = 12;
/** Margen derecho de la cápsula tras el texto. */
export const PILL_PADDING_END = 14;
/** Lo que ocupa el icono (o el círculo de «cargando»). */
export const ICON_SIZE = 18;
/** Espacio entre el icono y el texto. */
export const ICON_GAP = 7;

/** Dónde empieza el texto de la cápsula, desde su borde izquierdo. */
export const PILL_TEXT_START = PILL_PADDING_START + ICON_SIZE + ICON_GAP;
