import { useStore } from "zustand";
import { clamp } from "../../../../lib/clamp";
import { formatClock } from "../../../../lib/formatTime";
import { secondsSliderProps } from "../../utils/sliderProps";
import type { TimelineView } from "../../utils/timelineView";
import styles from "./Playhead.module.css";

/** Cuántas flechas hacen falta para recorrer el video entero. */
const SEEK_STEPS = 200;

interface PlayheadProps {
  timeline: TimelineView;
  /** De dónde a dónde va: el trozo del video. */
  start: number;
  end: number;
  duration: number;
  /** Mientras se recorta, el video no enseña lo que hay debajo. */
  isDimmed: boolean;
  onMove: (seconds: number) => void;
}

/**
 * La línea, fija en el centro: lo que hay debajo es lo que se ve y lo que suena.
 * Los toques la atraviesan; para el teclado es un slider.
 */
const Playhead = ({
  timeline,
  start,
  end,
  duration,
  isDimmed,
  onMove,
}: PlayheadProps) => {
  const now = useStore(timeline, (frame) => clamp(frame.now, start, end));
  return (
    <div
      className={styles.playhead}
      data-dimmed={isDimmed || undefined}
      {...secondsSliderProps({
        label: "Momento del video",
        value: now,
        min: start,
        max: end,
        step: Math.max(1 / 30, duration / SEEK_STEPS),
        onMove,
        // Como el tiempo de debajo: desde el principio del trozo.
        valueText: formatClock(now - start),
      })}
    />
  );
};

export default Playhead;
