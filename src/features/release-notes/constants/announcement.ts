/**
 * La novedad que anuncia el aviso del inicio, una sola vez a cada usuario.
 *
 * Va aparte de la lista (`RELEASE_NOTES`) porque el inicio la necesita y la
 * lista solo se descarga al abrirla. No hace falta cambiarla con cada novedad:
 * si la última es pequeña, se añade solo a la lista y no sale ningún aviso.
 */
export const ANNOUNCEMENT = {
  /** La fecha de la entrada de `RELEASE_NOTES` que se anuncia. */
  date: "2026-12-21",
  summary: "Música, notificaciones animadas, el clima y 9 cambios más",
};
