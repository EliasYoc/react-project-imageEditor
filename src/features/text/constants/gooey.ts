import { MAX_GOOEY_TEXTS } from "../../../editor/model/types";

/**
 * El aviso al activar «Fondo líquido»: el efecto no se ve hasta que la caja
 * se acerca a la de otro texto que también lo tenga.
 */
export const GOOEY_ENABLED_MESSAGE =
  "«Fondo líquido» activado: acerca este texto a otro que también lo tenga y sus cajas se fundirán";

/**
 * El aviso al pulsar «Fondo líquido» en un texto sin él cuando ya lo tienen
 * `MAX_GOOEY_TEXTS` textos.
 */
export const GOOEY_LIMIT_MESSAGE = `«Fondo líquido» se puede usar en ${MAX_GOOEY_TEXTS} textos como mucho: quítaselo a otro para activarlo en este`;

/** El aviso al pulsar «Fondo líquido» en un navegador sin WebGL 2. */
export const GOOEY_UNSUPPORTED_MESSAGE =
  "«Fondo líquido» no funciona en este navegador";
