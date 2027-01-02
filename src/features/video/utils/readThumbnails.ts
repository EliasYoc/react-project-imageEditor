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

/** Un fotograma entero, en pequeño. */
export type ThumbnailImage = HTMLCanvasElement | OffscreenCanvas;

export interface ThumbnailReader {
  /**
   * Las miniaturas de esos tramos, de una en una y en orden. Las de un tramo
   * sin fotogramas se saltan. Cada imagen es nueva: se puede guardar.
   */
  read: (
    slots: readonly ThumbnailSlot[]
  ) => AsyncGenerator<{ slot: ThumbnailSlot; image: ThumbnailImage }, void>;
  close: () => void;
}

/** El fotograma clave que cae justo al final de un tramo ya es del siguiente. */
const BEFORE_END_SECONDS = 0.001;

/**
 * De qué segundo es la miniatura de un tramo. Un fotograma clave se decodifica
 * él solo: el último antes del centro del tramo o, si no, el último de la otra
 * mitad. Si no hay ninguno (un video corto o con pocos), el del centro, que
 * obliga a decodificar desde el fotograma clave anterior.
 */
const thumbnailTime = async (
  packets: EncodedPacketSink,
  { start, end }: ThumbnailSlot
) => {
  const middle = (start + end) / 2;
  for (const before of [middle, end - BEFORE_END_SECONDS]) {
    const key = await packets.getKeyPacket(before, { metadataOnly: true });
    if (key && key.timestamp >= start) return key.timestamp;
  }
  return middle;
};

/**
 * Abre el video para leer sus miniaturas: el fotograma entero, lo justo de
 * grande para llenar `box`. Queda abierto entre una lectura y otra: abrirlo obliga a
 * leer el índice de todo el archivo. Null si el navegador no puede
 * decodificarlo.
 */
export const openThumbnails = async (
  file: File,
  box: Size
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
    const [width, height] = await Promise.all([
      track.getDisplayWidth(),
      track.getDisplayHeight(),
    ]);
    const scale = Math.max(box.width / width, box.height / height);
    const sink = new CanvasSink(track, {
      width: Math.round(width * scale),
      height: Math.round(height * scale),
      fit: "fill",
    });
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
