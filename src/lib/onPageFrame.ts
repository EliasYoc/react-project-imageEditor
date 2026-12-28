import { whilePageAway } from "./whilePageAway";

/**
 * Llama a `onFrame` en cada frame de la pantalla, con el tiempo en segundos.
 * Se para mientras el usuario está fuera de la página (`whilePageAway`) y, al
 * volver, el tiempo sigue donde se quedó. Devuelve cómo parar.
 */
export const onPageFrame = (onFrame: (seconds: number) => void) => {
  let handle = 0;
  /** Lo que el usuario ha estado fuera en total, en ms. */
  let awayTotal = 0;
  const start = () => {
    handle = requestAnimationFrame(function loop(now) {
      onFrame((now - awayTotal) / 1000);
      handle = requestAnimationFrame(loop);
    });
  };

  start();
  const stopWatching = whilePageAway(() => {
    cancelAnimationFrame(handle);
    const leftAt = performance.now();
    return () => {
      awayTotal += performance.now() - leftAt;
      start();
    };
  });
  return () => {
    stopWatching();
    cancelAnimationFrame(handle);
  };
};
