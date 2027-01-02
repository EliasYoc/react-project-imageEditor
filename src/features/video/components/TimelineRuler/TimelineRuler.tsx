import { useLayoutEffect, useRef } from "react";
import { prepareCanvas } from "../../../../lib/canvas";
import { formatTime } from "../../../../lib/formatTime";
import { RULER_HEIGHT } from "../../constants/timeline";
import { rulerMarks } from "../../utils/rulerMarks";
import type { TimelineView } from "../../utils/timelineView";
import styles from "./TimelineRuler.module.css";

interface TimelineRulerProps {
  timeline: TimelineView;
  /** El trozo del video: los segundos se cuentan desde su principio. */
  start: number;
  length: number;
}

/** Los segundos, encima de las barras, con un punto entre cada dos. */
const TimelineRuler = ({ timeline, start, length }: TimelineRulerProps) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useLayoutEffect(
    function drawSeconds() {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const { color, fontSize, fontFamily } = getComputedStyle(canvas);
      return timeline.onPaint((frame) => {
        const context = prepareCanvas(canvas, frame.width, RULER_HEIGHT);
        if (!context) return;
        context.fillStyle = color;
        context.font = `${fontSize} ${fontFamily}`;
        context.textAlign = "center";
        context.textBaseline = "middle";
        const middle = RULER_HEIGHT / 2;
        for (const { x, dotX, seconds } of rulerMarks(frame, start, length)) {
          // Los medios segundos no caben en «0:01»: su sitio queda vacío.
          if (Number.isInteger(seconds)) {
            context.fillText(formatTime(seconds), x, middle);
          }
          context.fillRect(dotX - 1, middle - 1, 2, 2);
        }
      });
    },
    [timeline, start, length]
  );

  return <canvas ref={canvasRef} className={styles.ruler} aria-hidden="true" />;
};

export default TimelineRuler;
