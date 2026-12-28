import { dateOf } from "../../../editor/elements/timeDate/timeDateFormat";
import type { CalendarDay } from "../../../editor/model/types";

/*
 * El día en que se tomó una foto, que la cámara guarda en sus datos EXIF. Un
 * bloque EXIF es un archivo TIFF pequeño: unas tablas (IFD) de entradas de 12
 * bytes, cada una con su etiqueta y dónde está su valor.
 */

/** «Exif» y dos ceros: lo que va antes del TIFF en un JPEG y en un HEIC. */
const EXIF_SIGNATURE = [0x45, 0x78, 0x69, 0x66, 0, 0];
const LITTLE_ENDIAN = 0x4949;
const EXIF_TABLE_TAG = 0x8769;
const DATE_TAKEN_TAG = 0x9003;
const ENTRY_SIZE = 12;

/** Dónde empieza el TIFF, o null si el archivo no lleva EXIF. */
const findTiff = (bytes: Uint8Array) => {
  let start = bytes.indexOf(EXIF_SIGNATURE[0]);
  while (start !== -1) {
    const from = start;
    if (EXIF_SIGNATURE.every((byte, index) => bytes[from + index] === byte)) {
      return start + EXIF_SIGNATURE.length;
    }
    start = bytes.indexOf(EXIF_SIGNATURE[0], start + 1);
  }
  return null;
};

/** «2024:03:12» (como lo escribe la cámara), o null si no es un día de verdad. */
const parseDay = (text: string): CalendarDay | null => {
  const [year, month, day] = text.split(":").map(Number);
  const taken = { year, month, day };
  const date = dateOf(taken);
  // Una cámara sin fecha escribe «0000:00:00».
  const isRealDay =
    date.getFullYear() === year &&
    date.getMonth() + 1 === month &&
    date.getDate() === day;
  return isRealDay ? taken : null;
};

/** El día en que se tomó la foto de `bytes`, o null si no lo trae. */
export const photoDateOf = (bytes: Uint8Array): CalendarDay | null => {
  const tiff = findTiff(bytes);
  if (tiff === null) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset + tiff);
  try {
    const isLittleEndian = view.getUint16(0) === LITTLE_ENDIAN;
    const uint16 = (at: number) => view.getUint16(at, isLittleEndian);
    const uint32 = (at: number) => view.getUint32(at, isLittleEndian);
    /** Dónde está el valor de `tag` en la tabla de `table`; null si no está. */
    const findValue = (table: number, tag: number) => {
      const count = uint16(table);
      for (let index = 0; index < count; index++) {
        const entry = table + 2 + index * ENTRY_SIZE;
        if (uint16(entry) === tag) return uint32(entry + 8);
      }
      return null;
    };
    const exifTable = findValue(uint32(4), EXIF_TABLE_TAG);
    if (exifTable === null) return null;
    const dateAt = findValue(exifTable, DATE_TAKEN_TAG);
    if (dateAt === null) return null;
    const letters = Array.from({ length: "2024:03:12".length }, (_, index) =>
      String.fromCharCode(view.getUint8(dateAt + index))
    );
    return parseDay(letters.join(""));
  } catch (error) {
    // Un EXIF cortado o roto apunta fuera del archivo: es como si no trajera.
    if (error instanceof RangeError) return null;
    throw error;
  }
};

export const readPhotoDate = async (photo: Blob) =>
  photoDateOf(new Uint8Array(await photo.arrayBuffer()));
