/** Un sticker Lottie: .json, o .tgs (el mismo JSON comprimido, de Telegram). */
export const STICKER_EXTENSIONS = [".json", ".tgs"] as const;

/** Lo que deja elegir el selector de archivos: imágenes (y GIFs) y stickers. */
export const INSERTABLE_FILE_TYPES = [
  "image/*",
  ...STICKER_EXTENSIONS,
  "application/json",
].join(",");

/** El fondo del documento sobre el que se inserta. */
export type InsertTarget = "canvas" | "video" | "photo";

const INSERT_TARGET_NAMES: Record<InsertTarget, string> = {
  canvas: "el lienzo",
  video: "el video",
  photo: "la imagen",
};

/** El aviso al soltar (o elegir) un archivo de un tipo que no se inserta. */
export const notInsertableMessage = (fileName: string, target: InsertTarget) =>
  `No se puede insertar «${fileName}» en ${INSERT_TARGET_NAMES[target]}`;
