import { useEffect, useRef, useState } from "react";
import type { VideoSource } from "../../../../editor/model/types";
import { useResizeObserver } from "../../../../hooks/useResizeObserver";
import { get2dContext, resizeCanvas } from "../../../../lib/canvas";
import styles from "./ThumbnailTrack.module.css";

/** Lo que mide cada miniatura en pantalla, más o menos: caben enteras. */
const THUMBNAIL_WIDTH = 38;
const THUMBNAIL_HEIGHT = 48;
const MIN_THUMBNAILS = 4;
/** Píxeles por píxel de CSS: más no se nota en algo tan pequeño. */
const PIXEL_RATIO = 2;
/** La separación entre dos miniaturas, en píxeles del canvas. */
const GAP = 1;

const CELL_WIDTH = THUMBNAIL_WIDTH * PIXEL_RATIO;
const CELL_HEIGHT = THUMBNAIL_HEIGHT * PIXEL_RATIO;

const thumbnailCount = (width: number) =>
  Math.max(MIN_THUMBNAILS, Math.round(width / THUMBNAIL_WIDTH));

/**
 * Las tiras ya terminadas de cada video: al volver a la sección Reproductor
 * salen enteras y no se vuelven a leer.
 */
const finishedTracks = new WeakMap<File, HTMLCanvasElement>();

/**
 * Pinta en `canvas` las miniaturas del video según llegan. Devuelve cómo
 * parar. Si no se pueden leer, la tira se queda lisa y funciona igual.
 */
const paintThumbnails = (
  canvas: HTMLCanvasElement,
  { file, duration }: VideoSource,
  count: number
) => {
  const size = { width: count * CELL_WIDTH, height: CELL_HEIGHT };
  resizeCanvas(canvas, size);
  const ctx = get2dContext(canvas);
  const finished = finishedTracks.get(file);
  if (finished?.width === size.width) {
    ctx.drawImage(finished, 0, 0);
    return () => {};
  }

  const abort = new AbortController();
  const { signal } = abort;
  const paint = async () => {
    const { readThumbnails } = await import("../../utils/readThumbnails");
    const thumbnails = readThumbnails(file, {
      duration,
      count,
      width: CELL_WIDTH - GAP,
      height: CELL_HEIGHT,
      signal,
    });
    for await (const { index, image } of thumbnails) {
      if (signal.aborted) return;
      ctx.drawImage(image, index * CELL_WIDTH, 0);
    }
    if (!signal.aborted) finishedTracks.set(file, copyOf(canvas));
  };
  void paint().catch((error: unknown) => {
    console.error("No se pudieron leer las miniaturas del video", error);
  });
  return () => abort.abort();
};

const copyOf = (canvas: HTMLCanvasElement) => {
  const copy = document.createElement("canvas");
  resizeCanvas(copy, canvas);
  get2dContext(copy).drawImage(canvas, 0, 0);
  return copy;
};

/** El fondo de la tira del video: miniaturas de todo él, de lado a lado. */
const ThumbnailTrack = ({ video }: { video: VideoSource }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  // Entre dos cantidades, el canvas solo se estira unos píxeles: no se vuelven
  // a leer con cada cambio de tamaño de la ventana.
  const [count, setCount] = useState(0);
  useResizeObserver(canvasRef, ({ contentRect }) =>
    setCount(contentRect.width > 0 ? thumbnailCount(contentRect.width) : 0)
  );

  useEffect(
    function showThumbnails() {
      const canvas = canvasRef.current;
      if (!canvas || count === 0) return;
      return paintThumbnails(canvas, video, count);
    },
    [video, count]
  );

  return (
    <div className={styles.track} aria-hidden="true">
      <canvas ref={canvasRef} className={styles.canvas} />
    </div>
  );
};

export default ThumbnailTrack;
