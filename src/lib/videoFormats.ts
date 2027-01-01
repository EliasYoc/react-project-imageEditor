import { MATROSKA, MP4, QTFF, WEBM } from "mediabunny";

/**
 * Los formatos de los videos habituales: MP4, MOV, WebM y MKV. Importa
 * mediabunny: solo desde los archivos que se cargan bajo demanda.
 */
export const VIDEO_FORMATS = [MP4, QTFF, WEBM, MATROSKA];
