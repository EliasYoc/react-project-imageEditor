import { useEffect, useRef, useState } from "react";
import type { VideoSource } from "../../../../editor/model/types";
import { useResizeObserver } from "../../../../hooks/useResizeObserver";
import { get2dContext, resizeCanvas } from "../../../../lib/canvas";
import type { ThumbnailSlot } from "../../utils/readThumbnails";
import { createThumbnailLoader } from "../../utils/thumbnailLoader";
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

const THUMBNAIL_SIZE = { width: CELL_WIDTH - GAP, height: CELL_HEIGHT };

/** El video repartido en `count` tramos iguales, uno por miniatura. */
const thumbnailSlots = (duration: number, count: number): ThumbnailSlot[] =>
  Array.from({ length: count }, (_, index) => ({
    start: (index / count) * duration,
    end: ((index + 1) / count) * duration,
  }));

/** Pinta en `canvas` las miniaturas del video según llegan. Devuelve cómo parar. */
const paintThumbnails = (
  canvas: HTMLCanvasElement,
  { file, duration }: VideoSource,
  count: number
) => {
  resizeCanvas(canvas, { width: count * CELL_WIDTH, height: CELL_HEIGHT });
  const ctx = get2dContext(canvas);
  const slots = thumbnailSlots(duration, count);
  const draw = () => {
    slots.forEach((slot, index) => {
      const image = loader.get(slot);
      if (image) ctx.drawImage(image, index * CELL_WIDTH, 0);
    });
  };
  const loader = createThumbnailLoader(file, THUMBNAIL_SIZE, draw);
  draw();
  loader.show(slots);
  return loader.stop;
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
