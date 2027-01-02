import type { PointerEvent } from "react";
import {
  secondsSliderProps,
  type SecondsSlider,
} from "../../utils/sliderProps";
import styles from "./TrimFrame.module.css";

interface TrimFrameProps {
  start: SecondsSlider;
  end: SecondsSlider;
  /** La barra se mantiene pulsada: lleva un borde azul y se puede mover. */
  isHeld: boolean;
  onPointerDown: (
    event: PointerEvent<HTMLElement>,
    handle: SecondsSlider
  ) => void;
}

/**
 * La píldora blanca con las dos asas, alrededor de la barra seleccionada: no
 * tapa nada de lo que recorta.
 */
const TrimFrame = ({ start, end, isHeld, onPointerDown }: TrimFrameProps) => (
  <>
    <div className={styles.frame} data-held={isHeld || undefined} />
    <div
      className={styles.handle}
      data-side="start"
      {...secondsSliderProps(start)}
      onPointerDown={(event) => onPointerDown(event, start)}
    />
    <div
      className={styles.handle}
      data-side="end"
      {...secondsSliderProps(end)}
      onPointerDown={(event) => onPointerDown(event, end)}
    />
  </>
);

export default TrimFrame;
