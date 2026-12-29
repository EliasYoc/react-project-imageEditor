/**
 * El aviso al activar «Fondo líquido»: el efecto no se ve hasta que la caja
 * se acerca a la de otro texto que también lo tenga.
 */
export const GOOEY_ENABLED_MESSAGE =
  "«Fondo líquido» activado: acerca este texto a otro que también lo tenga y sus cajas se fundirán";

/**
 * El aviso al pulsar «Fondo líquido» en un texto sin él cuando ya lo tienen
 * `limit` textos, el máximo de este equipo (`maxGooeyTexts`).
 */
export const gooeyLimitMessage = (limit: number) =>
  `«Fondo líquido» se puede usar en ${limit} textos como mucho: quítaselo a otro para activarlo en este`;

/** El aviso al pulsar «Fondo líquido» en un navegador sin WebGL 2. */
export const GOOEY_UNSUPPORTED_MESSAGE =
  "«Fondo líquido» no funciona en este navegador";

/** El aviso al pulsar «Fondo líquido» en un texto sin caja de fondo. */
export const GOOEY_NEEDS_BOX_MESSAGE =
  "El texto debe tener una caja de fondo para activar «Fondo líquido»";

/** El aviso al pulsar «Fondo líquido» en un texto con «Fondo desenfocado». */
export const GOOEY_NOT_WITH_BLUR_MESSAGE =
  "Quita «Fondo desenfocado» para activar «Fondo líquido»";
