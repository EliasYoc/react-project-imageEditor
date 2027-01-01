import { BlobSource, CanvasSink, EncodedPacketSink, Input } from "mediabunny";
import type { Size } from "../../../editor/model/types";
import { VIDEO_FORMATS } from "../../../lib/videoFormats";

/*
 * Lee fotogramas con mediabunny. Como `encodeVideo.ts`, se carga bajo demanda
 * (con `import()`): no lo reexportes desde un `index.ts` ni lo importes de
 * forma estática.
 */

/** El tramo del video que representa una miniatura, en segundos. */
export interface ThumbnailSlot {
  start: number;
  end: number;
}

export interface ThumbnailReader {
  /**
   * Las miniaturas de esos tramos, de una en una y en orden. Las de un tramo
   * sin fotogramas se saltan. Cada imagen es nueva: se puede guardar.
   */
  read: (
    slots: readonly ThumbnailSlot[]
  ) => AsyncGenerator<{ slot: ThumbnailSlot; image: CanvasImageSource }, void>;
  close: () => void;
}

/**
 * De qué segundo es la miniatura de un tramo. Sirve cualquier fotograma clave
 * que caiga en él: se decodifica él solo. Si no hay ninguno (un video corto o
 * con pocos), el del centro, que obliga a decodificar desde el fotograma clave
 * anterior.
 */
const thumbnailTime = async (
  packets: EncodedPacketSink,
  { start, end }: ThumbnailSlot
) => {
  const key = await packets.getKeyPacket(end, { metadataOnly: true });
  return key && key.timestamp >= start ? key.timestamp : (start + end) / 2;
};

/**
 * Abre el video para leer sus miniaturas de `size` píxeles (el fotograma las
 * llena, recortado). Queda abierto entre una lectura y otra: abrirlo obliga a
 * leer el índice de todo el archivo. Null si el navegador no puede
 * decodificarlo.
 */
export const openThumbnails = async (
  file: File,
  { width, height }: Size
): Promise<ThumbnailReader | null> => {
  const input = new Input({
    source: new BlobSource(file),
    formats: VIDEO_FORMATS,
  });
  try {
    const track = await input.getPrimaryVideoTrack();
    if (!track || !(await track.canDecode())) {
      input.dispose();
      return null;
    }
    const packets = new EncodedPacketSink(track);
    const sink = new CanvasSink(track, { width, height, fit: "cover" });
    return {
      read: async function* (slots) {
        const times = await Promise.all(
          slots.map((slot) => thumbnailTime(packets, slot))
        );
        let index = 0;
        for await (const frame of sink.canvasesAtTimestamps(times)) {
          const slot = slots[index];
          index += 1;
          if (frame) yield { slot, image: frame.canvas };
        }
      },
      close: () => input.dispose(),
    };
  } catch (error) {
    input.dispose();
    throw error;
  }
};
