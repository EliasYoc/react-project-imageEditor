import { Trash2 } from "lucide-react";
import {
  useRef,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { stopsToCss } from "../../../editor/engine/fill/css";
import {
  MIN_STOPS,
  addStop,
  moveStop,
  removeStop,
} from "../../../editor/engine/fill/stops";
import { rgbaToCss } from "../../../editor/model/color";
import type { Gradient } from "../../../editor/model/types";
import { createId } from "../../../lib/createId";
import { IconButton } from "../Button";
import styles from "./GradientStopsBar.module.css";

interface GradientStopsBarProps {
  gradient: Gradient;
  selectedId: string | null;
  onSelect: (id: string) => void;
  /** `mergeKey`: arrastrar una parada es un solo paso del historial. */
  onChange: (gradient: Gradient, mergeKey?: string) => void;
  /**
   * Al tocar una parada sin arrastrarla, o al pulsar Intro o Espacio en ella:
   * p. ej. para abrir su color junto a ella.
   */
  onStopClick?: (id: string, stop: HTMLElement) => void;
}

/** Lo que puede moverse el dedo al tocar una parada sin arrastrarla, en px. */
const TAP_TOLERANCE = 4;

/**
 * Barra con el degradado y sus paradas:
 * - arrastrar una parada la mueve; tocar la barra añade una (con el color que
 *   ya había en ese punto);
 * - con teclado, cada parada es un slider: flechas (±1 %, Shift ±10 %),
 *   Inicio/Fin, y Supr para quitarla;
 * - la papelera de su derecha quita la elegida (como Supr);
 * - tocar una parada sin moverla, o Intro o Espacio, llama a `onStopClick`.
 *
 * Siempre quedan al menos `MIN_STOPS` paradas.
 */
export const GradientStopsBar = ({
  gradient,
  selectedId,
  onSelect,
  onChange,
  onStopClick,
}: GradientStopsBarProps) => {
  const barRef = useRef<HTMLDivElement>(null);
  const canRemoveStops = gradient.stops.length > MIN_STOPS;
  const isSelectedInGradient = gradient.stops.some(
    (stop) => stop.id === selectedId
  );
  const draggingRef = useRef<string | null>(null);
  // Dónde empezó el toque y si ya se movió: un toque sin mover no es arrastre.
  const pressRef = useRef({ startX: 0, hasMoved: false });

  const offsetAt = (clientX: number) => {
    const rect = barRef.current?.getBoundingClientRect();
    if (!rect || !rect.width) return 0;
    return Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
  };

  const onBarPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    // Solo la barra: las paradas tienen su propio manejador.
    if (event.target !== event.currentTarget) return;
    const id = createId();
    const next = addStop(gradient, offsetAt(event.clientX), id);
    if (next === gradient) return; // ya hay el máximo de paradas
    onChange(next);
    onSelect(id);
  };

  const onStopPointerDown = (
    event: ReactPointerEvent<HTMLDivElement>,
    id: string
  ) => {
    event.stopPropagation();
    event.currentTarget.setPointerCapture?.(event.pointerId);
    draggingRef.current = id;
    pressRef.current = { startX: event.clientX, hasMoved: false };
    onSelect(id);
  };

  const onStopPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const id = draggingRef.current;
    if (!id) return;
    const press = pressRef.current;
    if (Math.abs(event.clientX - press.startX) > TAP_TOLERANCE) {
      press.hasMoved = true;
    }
    if (!press.hasMoved) return;
    onChange(moveStop(gradient, id, offsetAt(event.clientX)), `stop:${id}`);
  };

  const onStopPointerUp = () => {
    draggingRef.current = null;
  };

  const onStopKeyDown = (event: KeyboardEvent<HTMLDivElement>, id: string) => {
    const stop = gradient.stops.find((candidate) => candidate.id === id);
    if (!stop) return;
    const step = event.shiftKey ? 0.1 : 0.01;
    const moves: Record<string, number> = {
      ArrowRight: stop.offset + step,
      ArrowUp: stop.offset + step,
      ArrowLeft: stop.offset - step,
      ArrowDown: stop.offset - step,
      Home: 0,
      End: 1,
    };
    if ((event.key === "Enter" || event.key === " ") && onStopClick) {
      event.preventDefault();
      onStopClick(id, event.currentTarget);
    } else if (event.key in moves) {
      event.preventDefault();
      onChange(moveStop(gradient, id, moves[event.key]), `stop:${id}`);
    } else if (
      (event.key === "Delete" || event.key === "Backspace") &&
      canRemoveStops
    ) {
      event.preventDefault();
      onChange(removeStop(gradient, id));
    }
  };

  return (
    <div className={styles.row}>
      <div
        ref={barRef}
        className={styles.stopsBar}
        style={
          { "--stops-gradient": stopsToCss(gradient.stops) } as CSSProperties
        }
        onPointerDown={onBarPointerDown}
        title="Toca la barra para añadir una parada"
      >
        {gradient.stops.map((stop, index) => (
          <div
            key={stop.id}
            role="slider"
            tabIndex={0}
            aria-label={`Parada ${index + 1}`}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(stop.offset * 100)}
            aria-valuetext={`${Math.round(stop.offset * 100)} %`}
            data-selected={stop.id === selectedId || undefined}
            className={styles.stop}
            style={{
              left: `${stop.offset * 100}%`,
              // Sólido: su transparencia ya se ve en la barra.
              backgroundColor: rgbaToCss({ ...stop.color, a: 1 }),
            }}
            onPointerDown={(event) => onStopPointerDown(event, stop.id)}
            onPointerMove={onStopPointerMove}
            onPointerUp={onStopPointerUp}
            onPointerCancel={onStopPointerUp}
            onClick={(event) => {
              if (!pressRef.current.hasMoved) {
                onStopClick?.(stop.id, event.currentTarget);
              }
            }}
            onFocus={() => onSelect(stop.id)}
            onKeyDown={(event) => onStopKeyDown(event, stop.id)}
          />
        ))}
      </div>
      <IconButton
        icon={Trash2}
        size="sm"
        aria-label="Quitar parada"
        disabled={!isSelectedInGradient || !canRemoveStops}
        onClick={() => selectedId && onChange(removeStop(gradient, selectedId))}
      />
    </div>
  );
};
