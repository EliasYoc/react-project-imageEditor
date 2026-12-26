/*
 * El id del dibujo guardado de esta pestaña, en `sessionStorage`, que es de
 * cada pestaña y sobrevive a recargarla. Va en el inicio (con él se sabe al
 * momento, sin abrir la base de datos, si hay un dibujo): solo lleva esto.
 */
const TAB_DRAWING_KEY = "editor:dibujo";

export const rememberTabDrawing = (id: string | null) => {
  try {
    if (id === null) sessionStorage.removeItem(TAB_DRAWING_KEY);
    else sessionStorage.setItem(TAB_DRAWING_KEY, id);
  } catch {
    // Sin almacenamiento (bloqueado por el usuario), no se recuerda.
  }
};

/** El dibujo que tenía esta pestaña antes de recargarla (null si ninguno). */
export const rememberedTabDrawing = () => {
  try {
    return sessionStorage.getItem(TAB_DRAWING_KEY);
  } catch {
    return null;
  }
};
