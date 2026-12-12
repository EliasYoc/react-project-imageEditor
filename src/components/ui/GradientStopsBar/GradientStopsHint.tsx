import { classNames } from "../../../lib/classNames";
import styles from "./GradientStopsHint.module.css";
import { GRADIENT_STOPS_HINT } from "./stopsText";

interface GradientStopsHintProps {
  /** Para ajustar su margen en un panel (p. ej. acercarla a la barra). */
  className?: string;
}

/**
 * Ayuda encima de la barra de paradas, igual en el degradado de «Fondo» y en
 * el del texto.
 */
export const GradientStopsHint = ({ className }: GradientStopsHintProps) => (
  <p className={classNames(styles.hint, className)}>{GRADIENT_STOPS_HINT}</p>
);
