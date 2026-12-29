import { describe, expect, it } from "vitest";
import { photoDateOf } from "./readPhotoDate";

const text = (letters: string) =>
  Array.from(letters, (letter) => letter.charCodeAt(0));

/**
 * Un TIFF con lo justo: la tabla principal lleva a la de EXIF, y esa a la
 * fecha en que se tomó.
 */
const tiffWithDate = (date: string, isLittleEndian: boolean) => {
  const bytes = new Uint8Array(44 + date.length);
  const view = new DataView(bytes.buffer);
  const uint16 = (at: number, value: number) =>
    view.setUint16(at, value, isLittleEndian);
  const uint32 = (at: number, value: number) =>
    view.setUint32(at, value, isLittleEndian);
  bytes.set(text(isLittleEndian ? "II" : "MM"));
  uint16(2, 42);
  uint32(4, 8);
  // La tabla principal, en el 8, con una entrada: dónde está la de EXIF.
  uint16(8, 1);
  uint16(10, 0x8769);
  uint32(18, 26);
  // La de EXIF, en el 26, con otra: dónde está la fecha.
  uint16(26, 1);
  uint16(28, 0x9003);
  uint32(36, 44);
  bytes.set(text(date), 44);
  return bytes;
};

/** Un archivo con ese EXIF dentro, entre otros datos. */
const photoWith = (tiff: Uint8Array) =>
  new Uint8Array([
    ...[0xff, 0xd8, 0xff, 0xe1, 0, 0],
    // Una «E» suelta no es el principio del EXIF.
    ...text("E.Exif\0\0"),
    ...tiff,
    ...[0xff, 0xd9],
  ]);

describe("photoDateOf", () => {
  it.each([true, false])(
    "lee el día en que se tomó, en los dos órdenes de bytes (II: %s)",
    (isLittleEndian) => {
      const photo = photoWith(
        tiffWithDate("2024:03:12 10:20:30\0", isLittleEndian)
      );
      expect(photoDateOf(photo)).toEqual({ year: 2024, month: 3, day: 12 });
    }
  );

  it("sin EXIF, o con un día que no existe, no hay fecha", () => {
    expect(photoDateOf(new Uint8Array([0xff, 0xd8, 0xff, 0xd9]))).toBeNull();
    for (const date of [
      "0000:00:00 00:00:00",
      "2023:02:30 10:00:00",
      "    :  :     ",
    ]) {
      expect(photoDateOf(photoWith(tiffWithDate(date, true)))).toBeNull();
    }
  });

  it("un EXIF cortado no falla: es como si no trajera fecha", () => {
    const photo = photoWith(tiffWithDate("2024:03:12 10:20:30\0", true));
    for (const length of [16, 24, 40, 60]) {
      expect(photoDateOf(photo.slice(0, length))).toBeNull();
    }
  });
});
