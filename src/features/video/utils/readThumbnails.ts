import { BlobSource, CanvasSink, EncodedPacketSink, Input } from "mediabunny";
import { VIDEO_FORMATS } from "../../../lib/videoFormats";

/*
 * Lee fotogramas con mediabunny. Como `encodeVideo.ts`, se carga bajo demanda
 * (con `import()`): no lo reexportes desde un `index.ts` ni lo importes de
 * forma estática.
 */

export interface ThumbnailsRequest {
  /** Lo que dura el video, en segundos. */
  duration: number;
  /** Cuántas miniaturas, repartidas por todo el video. */
  count: number;
  /** El tamaño de cada una, en píxeles: el fotograma lo llena, recortado. */
  width: number;
  height: number;
  signal: AbortSignal;
}

/**
 * De qué segundo es la miniatura de cada tramo del video. Sirve cualquier
 * fotograma clave que caiga en su tramo: se decodifica él solo. Si no hay
 * ninguno (un video corto o con pocos), el del centro, que obliga a decodificar
 * desde el fotograma clave anterior.
 */
const thumbnailTimes = (
  packets: EncodedPacketSink,
  { duration, count }: ThumbnailsRequest
) =>
  Promise.all(
    Array.from({ length: count }, async (_, index) => {
      const start = (index / count) * duration;
      const end = ((index + 1) / count) * duration;
      const key = await packets.getKeyPacket(end, { metadataOnly: true });
      return key && key.timestamp >= start ? key.timestamp : (start + end) / 2;
    })
  );

/**
 * Las miniaturas del video, de una en una y en orden. Si el navegador no puede
 * decodificarlo, ninguna.
 */
export const readThumbnails = async function* (
  file: File,
  request: ThumbnailsRequest
): AsyncGenerator<{ index: number; image: CanvasImageSource }, void> {
  const { width, height, signal } = request;
  const input = new Input({
    source: new BlobSource(file),
    formats: VIDEO_FORMATS,
  });
  try {
    const track = await input.getPrimaryVideoTrack();
    if (!track || !(await track.canDecode())) return;
    const times = await thumbnailTimes(new EncodedPacketSink(track), request);
    const sink = new CanvasSink(track, { width, height, fit: "cover" });
    let index = 0;
    for await (const frame of sink.canvasesAtTimestamps(times)) {
      if (signal.aborted) return;
      if (frame) yield { index, image: frame.canvas };
      index += 1;
    }
  } finally {
    input.dispose();
  }
};
