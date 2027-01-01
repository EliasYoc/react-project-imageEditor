import { useLayoutEffect, useRef, useState } from "react";
import type { AudioClip } from "../../../../editor/model/types";
import { useResizeObserver } from "../../../../hooks/useResizeObserver";
import { classNames } from "../../../../lib/classNames";
import { useWaveform } from "../../utils/waveform";
import {
  drawVideoWave,
  readWaveColors,
  type WaveColors,
} from "../../utils/waveformDrawing";
import styles from "./AudioWave.module.css";

interface AudioWaveProps {
  /** El audio tal como se oye en el video (`audioInVideo`). */
  audio: AudioClip;
  videoDuration: number;
  /** Los px que quedan a cada lado del video, para las asas. */
  inset: number;
  /** Pequeña, debajo del título, y solo lo que suena. */
  isCompact?: boolean;
}

/**
 * La onda de un audio a la escala del video, en Reproductor: cada segundo está
 * debajo de la imagen con la que suena. Solo se mira.
 */
const AudioWave = ({
  audio,
  videoDuration,
  inset,
  isCompact = false,
}: AudioWaveProps) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const colorsRef = useRef<WaveColors | null>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const waveform = useWaveform();
  // Mientras se lee, la parte leída.
  const peaks =
    audio.peaks ?? (waveform.file === audio.file ? waveform.peaks : null);

  useResizeObserver(canvasRef, ({ contentRect }) => {
    if (canvasRef.current)
      colorsRef.current = readWaveColors(canvasRef.current);
    setSize({ width: contentRect.width, height: contentRect.height });
  });

  useLayoutEffect(
    function drawWave() {
      const canvas = canvasRef.current;
      const colors = colorsRef.current;
      if (!canvas || !colors || size.width === 0) return;
      const scale = (size.width - 2 * inset) / videoDuration;
      const left = inset + audio.startsAt * scale;
      drawVideoWave(canvas, colors, size, {
        peaks,
        bandLevels: audio.bandLevels,
        duration: audio.duration,
        scale,
        origin: left - audio.start * scale,
        from: left,
        to: left + audio.length * scale,
        inset,
        isCompact,
      });
    },
    [audio, peaks, videoDuration, inset, isCompact, size]
  );

  return (
    <canvas
      ref={canvasRef}
      className={classNames(styles.wave, isCompact && styles.compact)}
      aria-hidden="true"
    />
  );
};

export default AudioWave;
