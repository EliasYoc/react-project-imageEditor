/*
 * Qué dibujo guardado es el de esta pestaña. Cada pestaña guarda el suyo: con
 * dos abiertas, no se pisan.
 *
 * Mientras una pestaña tiene un dibujo, tiene su candado (Web Locks,
 * compartido por todas las pestañas de la app, como en `scratchFiles.ts`):
 * así ninguna otra lo abre ni lo borra. El navegador suelta los candados de
 * una pestaña al cerrarla o recargarla. Sin Web Locks (solo existen con
 * HTTPS o en localhost), se da por hecho que no hay otra pestaña.
 */

/** En `sessionStorage`, que es de cada pestaña y sobrevive a recargarla. */
const TAB_DRAWING_KEY = "editor:dibujo";

const lockName = (id: string) => `dibujo:${id}`;

const rememberTabDrawing = (id: string | null) => {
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

/**
 * Toma el candado de un dibujo y devuelve cómo soltarlo, o null si lo tiene
 * otra pestaña. Con `waitMs`, espera ese tiempo a que quede libre.
 */
const lockDrawing = (id: string, waitMs: number) =>
  new Promise<(() => void) | null>((resolve) => {
    if (typeof navigator.locks?.request !== "function") {
      resolve(() => {});
      return;
    }
    const waiting = new AbortController();
    const timer = setTimeout(() => waiting.abort(), waitMs);
    navigator.locks
      .request(
        lockName(id),
        waitMs > 0 ? { signal: waiting.signal } : { ifAvailable: true },
        (lock) => {
          clearTimeout(timer);
          if (!lock) {
            resolve(null);
            return;
          }
          return new Promise<void>((release) => resolve(release));
        }
      )
      .catch(() => resolve(null));
  });

let held: { id: string; release: () => void } | null = null;

/** El dibujo guardado que tiene esta pestaña (null si ninguno). */
export const heldDrawingId = () => held?.id ?? null;

/** Suelta el dibujo de esta pestaña: ya no es de nadie. */
export const releaseDrawing = () => {
  held?.release();
  held = null;
  rememberTabDrawing(null);
};

/**
 * Esta pestaña se queda con el dibujo `id` y suelta el que tuviera. Es false
 * si lo tiene otra pestaña.
 */
export const holdDrawing = async (id: string, waitMs = 0) => {
  if (held?.id === id) return true;
  const release = await lockDrawing(id, waitMs);
  if (!release) return false;
  releaseDrawing();
  held = { id, release };
  rememberTabDrawing(id);
  return true;
};
