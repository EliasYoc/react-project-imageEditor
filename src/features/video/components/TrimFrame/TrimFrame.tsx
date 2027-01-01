import type { PointerEvent } from "react";
import {
  secondsSliderProps,
  type SecondsSlider,
} from "../../utils/sliderProps";
import styles from "./TrimFrame.module.css";

export interface TrimHandle extends SecondsSlider {
  onPointerDown: (event: PointerEvent<HTMLElement>) => void;
}

/**
 * La píldora blanca con las dos asas de la barra seleccionada. Su sitio lo da la
 * barra (`framePosition`).
 */
const TrimFrame = ({ start, end }: { start: TrimHandle; end: TrimHandle }) => (
  <>
    <div className={styles.frame} />
    <div
      className={styles.handle}
      data-side="start"
      {...secondsSliderProps(start)}
      onPointerDown={start.onPointerDown}
    />
    <div
      className={styles.handle}
      data-side="end"
      {...secondsSliderProps(end)}
      onPointerDown={end.onPointerDown}
    />
  </>
);

export default TrimFrame;
