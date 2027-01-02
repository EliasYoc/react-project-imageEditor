/** A dónde va cada video en cuanto termine el salto en curso (null: a ningún sitio). */
const pendingTimes = new WeakMap<HTMLVideoElement, number | null>();

/**
 * Lleva el video a otro momento, de uno en uno.
 *
 * Al arrastrar por el video llegan muchos destinos seguidos, y cada salto
 * tarda (hay que decodificar el fotograma). Si el video aún está saltando, el
 * destino nuevo espera, y solo se pide el último: así no se acumulan saltos a
 * sitios por los que ya no se quiere pasar, ni se cancelan unos a otros sin
 * llegar a verse ninguno.
 */
export const seekVideo = (video: HTMLVideoElement, seconds: number) => {
  if (!pendingTimes.has(video)) {
    video.addEventListener("seeked", () => {
      const pending = pendingTimes.get(video) ?? null;
      pendingTimes.set(video, null);
      if (pending !== null) video.currentTime = pending;
    });
    pendingTimes.set(video, null);
  }
  if (video.seeking) pendingTimes.set(video, seconds);
  else video.currentTime = seconds;
};

/** A qué segundo va el video: el del salto que espera o, si no hay, en el que está. */
export const seekTarget = (video: HTMLVideoElement) =>
  pendingTimes.get(video) ?? video.currentTime;

/** Lleva el video a otro momento sin esperar al salto en curso, que se cancela. */
export const seekVideoNow = (video: HTMLVideoElement, seconds: number) => {
  if (pendingTimes.has(video)) pendingTimes.set(video, null);
  video.currentTime = seconds;
};
