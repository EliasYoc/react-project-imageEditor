import { useLayoutEffect, useRef, useState } from "react";
import type { AudioClip } from "../../../../editor/model/types";
import { useResizeObserver } from "../../../../hooks/useResizeObserver";
import {
  drawOverview,
  readWaveColors,
  type WaveColors,
} from "../../utils/waveformDrawing";
import styles from "./AudioOverview.module.css";

export interface AudioOverviewProps {
  audio: AudioClip;
  peaks: Float32Array | null;
}

/**
 * La canción entera en pequeño, con el trozo elegido marcado: en el
 * recortador solo se ve un poco alrededor del trozo. Solo se mira (el lector
 * de pantalla tiene los tiempos en el recortador).
 */
const AudioOverview = ({ audio, peaks }: AudioOverviewProps) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const colorsRef = useRef<WaveColors | null>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });

  useResizeObserver(canvasRef, ({ contentRect }) => {
    if (canvasRef.current)
      colorsRef.current = readWaveColors(canvasRef.current);
    setSize({ width: contentRect.width, height: contentRect.height });
  });

  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    const colors = colorsRef.current;
    if (!canvas || !colors || size.width === 0) return;
    drawOverview(canvas, colors, size.width, size.height, {
      peaks,
      duration: audio.duration,
      start: audio.start,
      length: audio.length,
    });
  });

  return (
    <canvas ref={canvasRef} className={styles.overview} aria-hidden="true" />
  );
};

export default AudioOverview;
