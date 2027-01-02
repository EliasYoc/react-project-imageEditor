import {
  useLayoutEffect,
  useRef,
  type PointerEvent,
  type ReactNode,
} from "react";
import { formatSeconds } from "../../../../lib/formatTime";
import type { StripName } from "../../stores/selectedStripStore";
import type { SecondsSlider } from "../../utils/sliderProps";
import { xAt, type TimelineView } from "../../utils/timelineView";
import TrimFrame from "../TrimFrame/TrimFrame";
import styles from "./TimelineBar.module.css";

/** Lo que tienen en común la barra del video y la del audio. */
export interface BarProps {
  isSelected: boolean;
  /** Se mantiene pulsada: se arrastra ella, y no el video. */
  isHeld?: boolean;
  /** Sus asas. */
  start: SecondsSlider;
  end: SecondsSlider;
  onPointerDown: (event: PointerEvent<HTMLElement>) => void;
  onHandlePointerDown: (
    event: PointerEvent<HTMLElement>,
    handle: SecondsSlider
  ) => void;
  /** Con una tecla o el lector de pantalla; los toques van con el puntero. */
  onSelect: () => void;
}

interface TimelineBarProps extends BarProps {
  name: StripName;
  timeline: TimelineView;
  /** Lo que dice su botón, sin seleccionar. */
  label: string;
  /** Lo que lleva escrito. */
  title?: ReactNode;
  /** Lo que lleva debajo de las asas, seleccionada. */
  children?: ReactNode;
}

/**
 * Lo que se toca de una barra, encima de su dibujo: un botón que la selecciona
 * y, seleccionada, el marco con sus asas y lo que dura. Lo escrito se queda a la
 * vista aunque la barra se salga de la pantalla.
 */
const TimelineBar = ({
  name,
  timeline,
  label,
  title,
  isSelected,
  isHeld = false,
  start,
  end,
  onPointerDown,
  onHandlePointerDown,
  onSelect,
  children,
}: TimelineBarProps) => {
  const barRef = useRef<HTMLDivElement>(null);
  const visiblePartRef = useRef<HTMLDivElement>(null);
  const from = start.value;
  const to = end.value;

  // Directamente en cada elemento, y no con variables CSS de la línea de tiempo:
  // en cada fotograma se recalcularía el estilo de todo lo que lleva dentro.
  useLayoutEffect(
    function placeBar() {
      return timeline.onPaint((frame) => {
        const bar = barRef.current;
        const visiblePart = visiblePartRef.current;
        if (!bar || !visiblePart) return;
        const left = xAt(frame, from);
        const right = frame.width - xAt(frame, to);
        bar.style.transform = `translateX(${left}px)`;
        bar.style.width = `${(to - from) * frame.scale}px`;
        visiblePart.style.left = `${Math.max(0, left)}px`;
        visiblePart.style.right = `${Math.max(0, right)}px`;
      });
    },
    [timeline, from, to]
  );
  return (
    <>
      <div
        ref={barRef}
        className={styles.bar}
        data-strip={name}
        data-selected={isSelected || undefined}
        data-held={isHeld || undefined}
        onPointerDown={onPointerDown}
      >
        {isSelected ? (
          <>
            {children}
            <TrimFrame
              start={start}
              end={end}
              isHeld={isHeld}
              onPointerDown={onHandlePointerDown}
            />
          </>
        ) : (
          <button
            type="button"
            className={styles.select}
            aria-label={label}
            onClick={onSelect}
          />
        )}
      </div>
      <div
        ref={visiblePartRef}
        className={styles.visiblePart}
        aria-hidden="true"
      >
        {title}
        {isSelected && (
          <span className={styles.length}>{formatSeconds(to - from)}</span>
        )}
      </div>
    </>
  );
};

export default TimelineBar;
