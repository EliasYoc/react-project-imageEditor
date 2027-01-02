import { useLayoutEffect, useRef } from "react";
import type { VideoClip, VideoSource } from "../../../../editor/model/types";
import { videoClipEnd } from "../../../../editor/model/videoClip";
import { prepareCanvas } from "../../../../lib/canvas";
import { BAR_RADIUS, VIDEO_STRIP_HEIGHT } from "../../constants/timeline";
import type { ThumbnailImage } from "../../utils/readThumbnails";
import { createThumbnailLoader } from "../../utils/thumbnailLoader";
import {
  MIN_THUMBNAIL_WIDTH,
  similarThumbnails,
  thumbnailStep,
  visibleThumbnails,
} from "../../utils/thumbnailSlots";
import { xAt, type TimelineView } from "../../utils/timelineView";
import styles from "./ThumbnailTrack.module.css";

/** Píxeles por píxel de CSS: más no se nota en algo tan pequeño. */
const PIXEL_RATIO = 2;
/** Lo que llenan las imágenes: una miniatura de ancho mediano. */
const IMAGE_BOX = {
  width: 1.5 * MIN_THUMBNAIL_WIDTH * PIXEL_RATIO,
  height: VIDEO_STRIP_HEIGHT * PIXEL_RATIO,
};
/** La separación entre dos miniaturas, en px. */
const GAP = 0.5;
/** Lo que oscurece lo recortado, para que destaque el trozo. */
const REST_SHADE = "rgb(0 0 0 / 55%)";

/** Una parte del video que se pinta en la tira. */
interface StripPart {
  start: number;
  end: number;
  /** El radio de sus esquinas, como en `roundRect`. */
  corners: number | number[];
  /** Recortada: no está en el video editado, y va en gris. */
  isRest?: boolean;
}

/**
 * Lo que se pinta del video: su trozo y, con la barra seleccionada, lo que se
 * recortó a cada lado. Entonces las esquinas del trozo las tapa su marco.
 */
const stripParts = (
  clip: VideoClip,
  duration: number,
  isSelected: boolean
): StripPart[] => {
  const { start } = clip;
  const end = videoClipEnd(clip);
  const radius = BAR_RADIUS;
  if (!isSelected) return [{ start, end, corners: radius }];
  const parts: StripPart[] = [
    { start: 0, end: start, corners: [radius, 0, 0, radius], isRest: true },
    { start, end, corners: 0 },
    {
      start: end,
      end: duration,
      corners: [0, radius, radius, 0],
      isRest: true,
    },
  ];
  return parts.filter((part) => part.end > part.start);
};

/** Pinta la imagen desde `x`, recortada por los lados que sobran para llenarlo. */
const drawThumbnail = (
  context: CanvasRenderingContext2D,
  image: ThumbnailImage,
  x: number,
  width: number
) => {
  const height = VIDEO_STRIP_HEIGHT;
  const scale = Math.min(image.width / width, image.height / height);
  const crop = { width: width * scale, height: height * scale };
  context.drawImage(
    image,
    (image.width - crop.width) / 2,
    (image.height - crop.height) / 2,
    crop.width,
    crop.height,
    x,
    0,
    width,
    height
  );
};

/** Deja en gris y más oscuro lo ya pintado en la zona de recorte del canvas. */
const shade = (context: CanvasRenderingContext2D, width: number) => {
  // Sin `filter`, que no funciona en todos los Safari.
  context.globalCompositeOperation = "saturation";
  context.fillStyle = "#000";
  context.fillRect(0, 0, width, VIDEO_STRIP_HEIGHT);
  context.globalCompositeOperation = "source-over";
  context.fillStyle = REST_SHADE;
  context.fillRect(0, 0, width, VIDEO_STRIP_HEIGHT);
};

interface ThumbnailTrackProps {
  video: VideoSource;
  clip: VideoClip;
  timeline: TimelineView;
  isSelected: boolean;
}

/**
 * Las miniaturas del trozo del video y, con la barra seleccionada, las de lo
 * recortado, en gris: se ve lo que se quita y lo que se puede recuperar. Solo se
 * pintan y se leen las que se ven: con el video entero, el canvas pasaría del
 * tamaño que admite iOS.
 */
const ThumbnailTrack = ({
  video: { file, duration },
  clip,
  timeline,
  isSelected,
}: ThumbnailTrackProps) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const loaderRef = useRef<ReturnType<typeof createThumbnailLoader>>(null);

  useLayoutEffect(
    function openVideo() {
      const loader = createThumbnailLoader(file, IMAGE_BOX, timeline.repaint);
      loaderRef.current = loader;
      return loader.stop;
    },
    [file, timeline]
  );

  useLayoutEffect(
    function drawThumbnails() {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const emptyColor = getComputedStyle(canvas).color;
      const parts = stripParts(clip, duration, isSelected);
      const range = {
        start: parts[0].start,
        end: parts[parts.length - 1].end,
        duration,
      };
      let asked = "";
      return timeline.onPaint((frame) => {
        const loader = loaderRef.current;
        const context = prepareCanvas(canvas, frame.width, VIDEO_STRIP_HEIGHT);
        if (!context || !loader) return;
        const slots = visibleThumbnails(frame, range);
        // Solo se piden otras cuando asoma o se va alguna.
        const shown = `${slots[0]?.start} ${slots.at(-1)?.end} ${slots.length}`;
        if (shown !== asked) loader.show(slots);
        asked = shown;

        // Todas del mismo ancho, también la última, que el final del video corta.
        const width = thumbnailStep(frame.scale) * frame.scale;
        for (const { start, end, corners, isRest } of parts) {
          const left = xAt(frame, start);
          const right = xAt(frame, end);
          if (right <= 0 || left >= frame.width) continue;
          context.save();
          context.beginPath();
          context.roundRect(left, 0, right - left, VIDEO_STRIP_HEIGHT, corners);
          context.clip();
          context.fillStyle = emptyColor;
          context.fillRect(0, 0, frame.width, VIDEO_STRIP_HEIGHT);
          for (const slot of slots) {
            // La que cae en un corte sale en las dos partes.
            if (slot.end <= start || slot.start >= end) continue;
            const image =
              loader.get(slot) ??
              similarThumbnails(slot, frame.scale, duration)
                .map(loader.get)
                .find(Boolean);
            if (image) {
              const x = xAt(frame, slot.start);
              drawThumbnail(context, image, x, width - GAP);
            }
          }
          if (isRest) shade(context, frame.width);
          context.restore();
        }
      });
    },
    [timeline, file, clip, duration, isSelected]
  );

  return <canvas ref={canvasRef} className={styles.track} aria-hidden="true" />;
};

export default ThumbnailTrack;
