/** Cuánto audio resume cada barra de la onda, en segundos. */
export const PEAK_SECONDS = 0.5;

/**
 * Suma la energía del audio por tramos (de `PEAK_SECONDS`) mientras se
 * decodifica, sin guardar las muestras: una canción de 4 minutos son 480
 * números en vez de 85 MB. Con eso se dibuja la onda y se busca la parte más
 * fuerte (`loudestStart`). Con otro `bucketSeconds`, los tramos duran eso.
 */
export const createPeakMeter = (
  duration: number,
  bucketSeconds = PEAK_SECONDS
) => {
  const count = Math.max(1, Math.ceil(duration / bucketSeconds));
  const energy = new Float64Array(count);
  const frames = new Uint32Array(count);
  const bucketAt = (seconds: number) =>
    Math.min(count - 1, Math.max(0, Math.floor(seconds / bucketSeconds)));

  return {
    /**
     * Añade un trozo decodificado: un array por canal, todos del mismo largo,
     * que empieza en el segundo `timestamp` del audio.
     */
    add(
      channels: readonly Float32Array[],
      timestamp: number,
      sampleRate: number
    ) {
      const length = channels[0]?.length ?? 0;
      let frame = 0;
      while (frame < length) {
        const bucket = bucketAt(timestamp + frame / sampleRate);
        // Hasta donde acaba el tramo (el último se queda con todo lo que sobre).
        const bucketEnd =
          bucket === count - 1
            ? length
            : Math.ceil(
                ((bucket + 1) * bucketSeconds - timestamp) * sampleRate
              );
        const end = Math.min(length, Math.max(frame + 1, bucketEnd));
        let sum = 0;
        for (const channel of channels) {
          for (let index = frame; index < end; index++) {
            sum += channel[index] * channel[index];
          }
        }
        energy[bucket] += sum / channels.length;
        frames[bucket] += end - frame;
        frame = end;
      }
    },

    /**
     * La onda hasta ahora: el volumen medio (RMS) de cada tramo, de 0 a 1,
     * donde 1 es el tramo más fuerte. Los tramos aún sin decodificar valen 0.
     */
    peaks() {
      const rms = new Float32Array(count);
      let loudest = 0;
      for (let index = 0; index < count; index++) {
        rms[index] = frames[index]
          ? Math.sqrt(energy[index] / frames[index])
          : 0;
        loudest = Math.max(loudest, rms[index]);
      }
      if (loudest > 0) {
        for (let index = 0; index < count; index++) rms[index] /= loudest;
      }
      return rms;
    },
  };
};

/**
 * Dónde empieza (en segundos) el trozo de `length` segundos con más energía:
 * casi siempre el estribillo. Con empates, el primero.
 */
export const loudestStart = (
  peaks: Float32Array,
  length: number,
  duration: number
) => {
  const latestStart = duration - length;
  const size = Math.max(1, Math.round(length / PEAK_SECONDS));
  const lastIndex = Math.min(
    peaks.length - size,
    Math.floor(latestStart / PEAK_SECONDS)
  );
  if (lastIndex <= 0) return 0;

  let sum = 0;
  for (let index = 0; index < size; index++) sum += peaks[index] ** 2;
  let best = sum;
  let bestIndex = 0;
  for (let index = 1; index <= lastIndex; index++) {
    sum += peaks[index + size - 1] ** 2 - peaks[index - 1] ** 2;
    // Con margen: la suma deslizante arrastra errores de redondeo.
    if (sum > best + 1e-9) {
      best = sum;
      bestIndex = index;
    }
  }
  return Math.min(latestStart, bestIndex * PEAK_SECONDS);
};
