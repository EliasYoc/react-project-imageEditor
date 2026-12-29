import { releaseImageAnimation } from "../../../editor/elements/imageAnimations";
import { releaseImage } from "../../../editor/elements/imageCache";
import { releaseFramePhotos } from "../../../editor/elements/photoFrame/framePhotos";

interface InsertedFile {
  file: File;
  /** La huella de su contenido (null si no hay huella). */
  key: string | null;
}

/**
 * Los archivos ya insertados, por su URL blob:. Se sueltan con
 * `releaseUnusedUrls`.
 */
const insertedFiles = new Map<string, InsertedFile>();
/** Las mismas URL, por la huella de su contenido. */
const urlsByContent = new Map<string, string>();
/**
 * URL ya insertadas que se están volviendo a insertar (cuántas veces a la
 * vez). Mientras se lee el archivo aún no están en el documento: no se
 * pueden soltar.
 */
const reinsertingCounts = new Map<string, number>();

/**
 * Huella del contenido del archivo (SHA-256 en hexadecimal). `crypto.subtle`
 * solo existe con HTTPS (o en localhost): sin él no hay huella (null) y cada
 * inserción lleva su propia URL.
 */
const fingerprint = async (file: Blob) => {
  if (!globalThis.crypto?.subtle) return null;
  const digest = await crypto.subtle.digest(
    "SHA-256",
    await file.arrayBuffer()
  );
  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0")
  ).join("");
};

/** La URL blob: de un archivo que se va a insertar. */
export interface ObjectUrl {
  src: string;
  /** La guarda para la próxima vez (al insertarlo bien). */
  keep: () => void;
  /**
   * Si al final no se insertó: suelta la URL si era nueva. Si ya estaba
   * insertada, la deja como estaba (se soltará cuando no la use nadie).
   */
  release: () => void;
}

/** Suelta la URL y lo que se abrió de su archivo (la imagen, la animación o sus recortes). */
const releaseUrl = (src: string) => {
  URL.revokeObjectURL(src);
  releaseImage(src);
  releaseImageAnimation(src);
  releaseFramePhotos(src);
};

/** Una URL ya insertada que se vuelve a insertar: no se suelta mientras tanto. */
const reuseUrl = (src: string): ObjectUrl => {
  reinsertingCounts.set(src, (reinsertingCounts.get(src) ?? 0) + 1);
  let isFinished = false;
  const finish = () => {
    if (isFinished) return;
    isFinished = true;
    const count = (reinsertingCounts.get(src) ?? 1) - 1;
    if (count > 0) reinsertingCounts.set(src, count);
    else reinsertingCounts.delete(src);
  };
  return { src, keep: finish, release: finish };
};

/**
 * La URL blob: con la que se inserta un archivo. Si ese mismo contenido ya
 * se insertó (aunque se vuelva a elegir en el selector), es la misma URL:
 * así los elementos con el mismo GIF o sticker comparten su animación, y 30
 * copias se pintan una sola vez por fotograma.
 */
export const objectUrlFor = async (file: File): Promise<ObjectUrl> => {
  const key = await fingerprint(file);
  const shared = key === null ? undefined : urlsByContent.get(key);
  if (shared) return reuseUrl(shared);
  const src = URL.createObjectURL(file);
  return {
    src,
    keep: () => {
      insertedFiles.set(src, { file, key });
      if (key !== null) urlsByContent.set(key, src);
    },
    release: () => releaseUrl(src),
  };
};

/** El archivo de una imagen insertada, por su URL (para guardarlo). */
export const insertedFile = (src: string) => insertedFiles.get(src)?.file;

/** La URL de un archivo de un dibujo guardado, que vuelve a estar insertado. */
export const reinsertFile = async (file: File) => {
  const url = await objectUrlFor(file);
  url.keep();
  return url.src;
};

/**
 * Suelta las URL de los archivos insertados que ya no usa ningún elemento
 * (`usedSources`: los del documento y los de su historial), con lo que se
 * abrió de ellos. Si se vuelve a insertar el mismo archivo, tendrá otra URL.
 */
export const releaseUnusedUrls = (usedSources: ReadonlySet<string>) => {
  for (const [src, { key }] of insertedFiles) {
    if (usedSources.has(src) || reinsertingCounts.has(src)) continue;
    insertedFiles.delete(src);
    if (key !== null && urlsByContent.get(key) === src) {
      urlsByContent.delete(key);
    }
    releaseUrl(src);
  }
};
