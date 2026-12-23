/**
 * La URL de cada carátula, creada una vez por imagen. No se sueltan: son
 * pocas (una por audio elegido) y pequeñas, y el historial puede volver a
 * necesitarlas al deshacer.
 */
const coverUrls = new WeakMap<Blob, string>();

export const coverUrlFor = (cover: Blob) => {
  let url = coverUrls.get(cover);
  if (!url) {
    url = URL.createObjectURL(cover);
    coverUrls.set(cover, url);
  }
  return url;
};
