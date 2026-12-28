/** Una imagen de una opción del menú «Insertar», en px dentro de su cuadro. */
export interface TileSticker {
  src: string;
  width: number;
  height: number;
  top: number;
  /** Pegada a la izquierda o a la derecha: el ancho del cuadro cambia. */
  left?: number;
  right?: number;
  /** Cuánto está girada, en grados. */
  tilt?: number;
}

/** El nombre de una opción, dibujado con la letra de su diseño (`TileName`). */
export interface NameImage {
  src: string;
  width: number;
}
