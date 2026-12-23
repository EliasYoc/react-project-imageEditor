/**
 * Los archivos que ofrece el selector de «Añadir audio». Las extensiones van
 * también por si el sistema no reconoce el tipo de alguno (p. ej. .opus).
 */
export const AUDIO_FILE_TYPES =
  "audio/*,.mp3,.m4a,.aac,.wav,.ogg,.oga,.opus,.flac";

/** Los avisos al elegir un archivo que no se puede usar. */
export const AUDIO_FILE_ERRORS = {
  noAudio: "Este archivo no tiene sonido",
  unsupported:
    "Este navegador no puede leer este audio. Prueba con un MP3 o un M4A",
  tooLong: "El audio dura más de 20 minutos",
  unsupportedBrowser:
    "Este navegador no puede añadir audio. Actualízalo para usar esta función",
} as const;
