/**
 * Opacidad mínima del color de la caja de fondo: más transparente, el texto
 * (de un color que se lee sobre la caja) se leería según la foto de debajo, no según
 * la caja.
 */
export const MIN_BOX_ALPHA = 0.5;

/**
 * Opacidad máxima con «Fondo desenfocado»: más opaca, el desenfoque no se
 * vería.
 */
export const MAX_BLURRED_BOX_ALPHA = 0.9;

/** Casilla que pone o quita la caja, en «Fuente y estilo». */
export const BOX_TOGGLE_LABEL = "Caja de fondo";

/** Selector del color de la caja, en «Fuente y estilo». */
export const BOX_COLOR_LABEL = "Color de la caja";

/**
 * Su ayuda ⓘ. Dice solo lo que pasa con el texto tal como está ahora
 * (`isTextMatchedToBox`): explicar los dos casos a la vez no se entendía.
 */
export const BOX_COLOR_HELP = {
  textMatched:
    "Si cambias este color, las letras cambian solas para combinar con la caja.",
  boxOnly: "Este color solo cambia la caja. Las letras se quedan como están.",
} as const;
