import { useLayoutEffect, useRef } from "react";
import type { AudioClip } from "../../../../editor/model/types";
import { useWaveform } from "../../utils/waveform";
import {
  drawVideoWave,
  readVideoWaveColors,
} from "../../utils/waveformDrawing";
import styles from "./AudioWave.module.css";

/** Lo que se ve de la línea de tiempo del video (ver `createTimelineView`). */
interface Timeline {
  onPaint: (
    painter: (frame: { now: number; scale: number; width: number }) => void
  ) => () => void;
}

interface AudioWaveProps {
  /** El audio tal como se oye en el video (`audioInVideo`). */
  audio: AudioClip;
  timeline: Timeline;
  height: number;
  /** El radio de sus esquinas. */
  radius: number;
  /** El resto de la canción se ve a los lados. */
  isSelected: boolean;
}

/**
 * La onda de un audio a la escala del video, en Reproductor: cada segundo está
 * debajo de la imagen con la que suena. Solo se mira.
 */
const AudioWave = ({
  audio,
  timeline,
  height,
  radius,
  isSelected,
}: AudioWaveProps) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const waveform = useWaveform();
  // Mientras se lee, la parte leída.
  const peaks =
    audio.peaks ?? (waveform.file === audio.file ? waveform.peaks : null);

  useLayoutEffect(
    function drawWave() {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const colors = readVideoWaveColors(canvas);
      return timeline.onPaint(({ now, scale, width }) => {
        const from = width / 2 + (audio.startsAt - now) * scale;
        drawVideoWave(canvas, colors, {
          width,
          height,
          peaks,
          bandLevels: audio.bandLevels,
          duration: audio.duration,
          scale,
          origin: from - audio.start * scale,
          from,
          to: from + audio.length * scale,
          radius,
          isSelected,
        });
      });
    },
    [audio, peaks, timeline, height, radius, isSelected]
  );

  return <canvas ref={canvasRef} className={styles.wave} aria-hidden="true" />;
};

export default AudioWave;
