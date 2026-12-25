import { isStickerFile } from "./isStickerFile";

/**
 * El archivo es de un tipo que se inserta: una imagen (también un GIF) o un
 * sticker Lottie, lo mismo que deja elegir «Insertar archivos». Si de verdad
 * se puede abrir, se ve al leerlo.
 */
export const isInsertableFile = (file: File) =>
  file.type.startsWith("image/") || isStickerFile(file);
