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

interface ThumbnailTrackProps {
  video: VideoSource;
  clip: VideoClip;
  timeline: TimelineView;
  isSelected: boolean;
}

/**
 * Las miniaturas del trozo del video. Solo se pintan y se leen las que se ven:
 * con el video entero, el canvas pasaría del tamaño que admite iOS.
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
      const range = { start: clip.start, end: videoClipEnd(clip), duration };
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

        const left = xAt(frame, range.start);
        context.save();
        context.beginPath();
        context.roundRect(
          left,
          0,
          xAt(frame, range.end) - left,
          VIDEO_STRIP_HEIGHT,
          isSelected ? 0 : BAR_RADIUS
        );
        context.clip();
        context.fillStyle = emptyColor;
        context.fillRect(0, 0, frame.width, VIDEO_STRIP_HEIGHT);
        // Todas del mismo ancho, también la última, que el final del video corta.
        const width = thumbnailStep(frame.scale) * frame.scale;
        for (const slot of slots) {
          const image =
            loader.get(slot) ??
            similarThumbnails(slot, frame.scale, duration)
              .map(loader.get)
              .find(Boolean);
          if (image) {
            drawThumbnail(context, image, xAt(frame, slot.start), width - GAP);
          }
        }
        context.restore();
      });
    },
    [timeline, file, clip, duration, isSelected]
  );

  return <canvas ref={canvasRef} className={styles.track} aria-hidden="true" />;
};

export default ThumbnailTrack;
