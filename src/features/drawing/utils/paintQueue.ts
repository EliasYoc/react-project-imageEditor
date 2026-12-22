/**
 * Lo que se puede pintar en un fotograma, en ms: el resto es para la
 * animación con que se abre la biblioteca.
 */
const FRAME_BUDGET_MS = 6;

/** Lo que falta por pintar, en el orden en que se pidió. */
const waiting = new Set<() => void>();
let isScheduled = false;

const schedule = () => {
  isScheduled = true;
  requestAnimationFrame(paintNext);
};

const paintNext = () => {
  isScheduled = false;
  const start = performance.now();
  for (const paint of waiting) {
    waiting.delete(paint);
    paint();
    if (performance.now() - start >= FRAME_BUDGET_MS) break;
  }
  if (waiting.size) schedule();
};

/**
 * Pinta `paint` en uno de los próximos fotogramas, repartidos para no parar la
 * pantalla: pintar todas las vistas previas de una vez la congelaba al abrir
 * la biblioteca. Devuelve una función que lo cancela.
 */
export const queuePaint = (paint: () => void) => {
  waiting.add(paint);
  if (!isScheduled) schedule();
  return () => {
    waiting.delete(paint);
  };
};
