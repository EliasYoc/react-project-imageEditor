/** Filas de la lista de fuentes, que se llena por columnas (`FontPicker`). */
export const FONT_ROWS = 2;

/**
 * La fuente a la que lleva una flecha, según su sitio en pantalla y no según
 * el orden de la lista: con las fuentes por columnas, la siguiente de la
 * lista está debajo, no a la derecha. En un borde se queda donde está.
 * Devuelve `null` si la tecla no es una flecha.
 */
export const fontIndexAfterArrow = (
  index: number,
  key: string,
  count: number
): number | null => {
  const row = index % FONT_ROWS;
  const targets: Record<string, number> = {
    ArrowUp: row > 0 ? index - 1 : index,
    ArrowDown: row < FONT_ROWS - 1 ? index + 1 : index,
    ArrowLeft: index - FONT_ROWS,
    ArrowRight: index + FONT_ROWS,
  };
  if (!(key in targets)) return null;
  const target = targets[key];
  return target >= 0 && target < count ? target : index;
};
