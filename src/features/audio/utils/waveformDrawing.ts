import { MAX_CLIP_SECONDS } from "../../../editor/model/audioClip";
import { BAND_COUNT, bandLevelAt } from "../../../lib/audio/bandLevels";
import { PEAK_SECONDS } from "../../../lib/audio/peaks";
import { prepareCanvas } from "../../../lib/canvas";

/** Cada barra de la onda: 2 px de ancho y 2 px de hueco. */
const BAR_WIDTH = 2;
const BAR_PITCH = 4;

/** Lo que mide la ventana con el trozo más largo: cabe en la hoja de un móvil. */
export const MAX_WINDOW_WIDTH = 240;

/** Como mucho, una barra por cada tramo de la onda (`PEAK_SECONDS`). */
const MAX_PX_PER_SECOND = BAR_PITCH / PEAK_SECONDS;

/**
 * Píxeles por segundo del recortador: los que dejan que el trozo más largo que
 * se puede elegir de este audio quepa en `MAX_WINDOW_WIDTH`.
 */
export const trimmerScale = (duration: number) =>
  Math.min(
    MAX_PX_PER_SECOND,
    MAX_WINDOW_WIDTH / Math.min(MAX_CLIP_SECONDS, duration)
  );

/** Los colores de la onda, de las variables CSS del canvas. */
export interface WaveColors {
  wave: string;
  selectedWave: string;
  window: string;
  playhead: string;
  playheadFill: string;
}

export const readWaveColors = (canvas: HTMLCanvasElement): WaveColors => {
  const style = getComputedStyle(canvas);
  const read = (name: string) => style.getPropertyValue(name).trim();
  return {
    wave: read("--wave-color"),
    selectedWave: read("--selected-wave-color"),
    window: read("--window-color"),
    playhead: read("--playhead-color"),
    playheadFill: read("--playhead-fill"),
  };
};

/** El volumen de la onda en el segundo `time`, entre dos tramos (de 0 a 1). */
const levelAt = (peaks: Float32Array | null, time: number) => {
  if (!peaks || peaks.length === 0) return 0;
  const position = Math.max(0, time / PEAK_SECONDS - 0.5);
  const index = Math.min(peaks.length - 1, Math.floor(position));
  const next = Math.min(peaks.length - 1, index + 1);
  const fraction = Math.min(1, position - index);
  return peaks[index] + (peaks[next] - peaks[index]) * fraction;
};

interface Bars {
  /** El volumen de la barra que empieza en ese segundo del audio (de 0 a 1). */
  levelAt: (time: number) => number;
  /** Píxeles por segundo. */
  scale: number;
  /** Dónde (en px) cae el segundo 0 del audio. */
  origin: number;
  /** Lo que dura el audio: no se dibujan barras después. */
  duration: number;
  /** Centro y altura máxima de las barras. */
  middle: number;
  /** Las barras salen de abajo en vez de crecer desde su centro. */
  isGrounded?: boolean;
  maxHeight: number;
  minHeight: number;
  from: number;
  to: number;
}

/** Las barras que caen entre `from` y `to` (en px). */
const drawBars = (context: CanvasRenderingContext2D, bars: Bars) => {
  const endX = Math.min(bars.to, bars.origin + bars.duration * bars.scale);
  const first = Math.ceil((bars.from - bars.origin) / BAR_PITCH);
  context.beginPath();
  for (let x = bars.origin + first * BAR_PITCH; x < endX; x += BAR_PITCH) {
    const time = (x - bars.origin + BAR_WIDTH / 2) / bars.scale;
    const height =
      bars.minHeight + bars.levelAt(time) * (bars.maxHeight - bars.minHeight);
    context.roundRect(
      x,
      bars.isGrounded
        ? bars.middle + bars.maxHeight / 2 - height
        : bars.middle - height / 2,
      BAR_WIDTH,
      height,
      BAR_WIDTH / 2
    );
  }
  context.fill();
};

export interface TrimmerLayout {
  width: number;
  height: number;
  /** Dónde empieza la ventana del trozo (px). */
  windowLeft: number;
  /** Píxeles por segundo. */
  scale: number;
}

export interface TrimmerFrame {
  peaks: Float32Array | null;
  duration: number;
  start: number;
  length: number;
  /** Segundos desde el inicio del trozo de lo que suena (null sin sonar). */
  playhead: number | null;
}

const WINDOW_RADIUS = 10;
const WINDOW_BORDER = 2;
const PLAYHEAD_WIDTH = 2;
const PLAYHEAD_INSET = 4;
/** Arriba y abajo de las barras dentro de la ventana. */
const BARS_MARGIN = 8;

/**
 * El recortador: la onda que se arrastra, la ventana fija con el trozo
 * elegido (en blanco) y, mientras suena, por dónde va.
 */
export const drawTrimmer = (
  canvas: HTMLCanvasElement,
  colors: WaveColors,
  layout: TrimmerLayout,
  frame: TrimmerFrame
) => {
  const { width, height, windowLeft, scale } = layout;
  const context = prepareCanvas(canvas, width, height);
  if (!context) return;
  const windowWidth = frame.length * scale;
  const bars: Bars = {
    levelAt: (time) => levelAt(frame.peaks, time),
    scale,
    origin: windowLeft - frame.start * scale,
    duration: frame.duration,
    middle: height / 2,
    maxHeight: height - 2 * BARS_MARGIN - 4,
    minHeight: 4,
    from: 0,
    to: width,
  };

  context.fillStyle = colors.wave;
  drawBars(context, bars);

  context.save();
  context.beginPath();
  context.roundRect(windowLeft, 0, windowWidth, height, WINDOW_RADIUS);
  context.clip();
  context.fillStyle = colors.window;
  context.fillRect(windowLeft, 0, windowWidth, height);
  context.fillStyle = colors.selectedWave;
  drawBars(context, {
    ...bars,
    from: windowLeft,
    to: windowLeft + windowWidth,
  });
  if (frame.playhead !== null) {
    // Por dentro del borde de la ventana: debajo de él no se vería dónde
    // agarrarla.
    const x = Math.max(
      windowLeft + WINDOW_BORDER,
      Math.min(
        windowLeft + windowWidth - WINDOW_BORDER - PLAYHEAD_WIDTH,
        windowLeft + frame.playhead * scale
      )
    );
    context.fillStyle = colors.playheadFill;
    context.fillRect(windowLeft, 0, x - windowLeft, height);
    context.fillStyle = colors.playhead;
    context.beginPath();
    context.roundRect(
      x,
      PLAYHEAD_INSET,
      PLAYHEAD_WIDTH,
      height - 2 * PLAYHEAD_INSET,
      PLAYHEAD_WIDTH / 2
    );
    context.fill();
  }
  context.restore();

  context.strokeStyle = colors.selectedWave;
  context.lineWidth = WINDOW_BORDER;
  context.beginPath();
  context.roundRect(
    windowLeft + WINDOW_BORDER / 2,
    WINDOW_BORDER / 2,
    windowWidth - WINDOW_BORDER,
    height - WINDOW_BORDER,
    WINDOW_RADIUS - WINDOW_BORDER / 2
  );
  context.stroke();
};

export interface OverviewFrame {
  peaks: Float32Array | null;
  duration: number;
  start: number;
  length: number;
}

const OVERVIEW_RADIUS = 4;
const OVERVIEW_BORDER = 1.5;

/** La canción entera en pequeño, con el trozo elegido marcado. */
export const drawOverview = (
  canvas: HTMLCanvasElement,
  colors: WaveColors,
  width: number,
  height: number,
  frame: OverviewFrame
) => {
  const context = prepareCanvas(canvas, width, height);
  if (!context) return;
  const scale = width / frame.duration;
  context.fillStyle = colors.wave;
  drawBars(context, {
    levelAt: (time) => levelAt(frame.peaks, time),
    scale,
    origin: 0,
    duration: frame.duration,
    middle: height / 2,
    maxHeight: height - 2,
    minHeight: 3,
    from: 0,
    to: width,
  });

  const left = frame.start * scale;
  const windowWidth = Math.max(OVERVIEW_RADIUS * 2, frame.length * scale);
  context.fillStyle = colors.window;
  context.strokeStyle = colors.selectedWave;
  context.lineWidth = OVERVIEW_BORDER;
  context.beginPath();
  context.roundRect(
    left + OVERVIEW_BORDER / 2,
    OVERVIEW_BORDER / 2,
    windowWidth - OVERVIEW_BORDER,
    height - OVERVIEW_BORDER,
    OVERVIEW_RADIUS
  );
  context.fill();
  context.stroke();
};

/** Los colores de la barra del audio de un video, de las variables CSS del canvas. */
export interface VideoWaveColors {
  bar: string;
  wave: string;
  /** Lo que no suena, a los lados. */
  rest: string;
  restWave: string;
}

export const readVideoWaveColors = (
  canvas: HTMLCanvasElement
): VideoWaveColors => {
  const style = getComputedStyle(canvas);
  const read = (name: string) => style.getPropertyValue(name).trim();
  return {
    bar: read("--bar-color"),
    wave: read("--wave-color"),
    rest: read("--rest-color"),
    restWave: read("--rest-wave-color"),
  };
};

export interface VideoWaveFrame {
  width: number;
  height: number;
  peaks: Float32Array | null;
  bandLevels: Uint8Array | null;
  /** Lo que dura el archivo. */
  duration: number;
  /** Píxeles por segundo: los del video. */
  scale: number;
  /** Dónde (en px) cae el segundo 0 del archivo. */
  origin: number;
  /** De dónde a dónde suena (en px). */
  from: number;
  to: number;
  /** El radio de las esquinas de la barra. */
  radius: number;
  /** Se ve también lo que no suena. */
  isSelected: boolean;
}

/**
 * El volumen de una barra que dura `seconds`. En un video largo, la media de
 * ese rato. En uno corto caben varias barras en cada tramo de la onda, y
 * saldrían todas iguales: el detalle lo ponen las bandas, 30 por segundo.
 */
const detailedLevel = (
  { peaks, bandLevels }: VideoWaveFrame,
  time: number,
  seconds: number
) => {
  if (!peaks) return 0;
  if (seconds > PEAK_SECONDS) {
    const first = Math.floor(time / PEAK_SECONDS);
    const last = Math.max(
      first + 1,
      Math.ceil((time + seconds) / PEAK_SECONDS)
    );
    const levels = peaks.subarray(first, last);
    return levels.reduce((sum, level) => sum + level, 0) / (levels.length || 1);
  }
  const level = levelAt(peaks, time);
  if (!bandLevels) return level;
  let sum = 0;
  for (let band = 0; band < BAND_COUNT; band++) {
    sum += bandLevelAt(bandLevels, band, time);
  }
  return level * (0.25 + (0.75 * sum) / BAND_COUNT);
};

/** Lo que mide la onda más alta: encima queda sitio para el título. */
const VIDEO_WAVE_HEIGHT = 14;
/** Lo que queda debajo de la onda. */
const VIDEO_WAVE_BOTTOM = 4;

/**
 * La barra del audio debajo de su video: lo que suena y, seleccionada, el resto
 * del archivo a los lados. Solo se dibuja lo que se ve.
 */
export const drawVideoWave = (
  canvas: HTMLCanvasElement,
  colors: VideoWaveColors,
  frame: VideoWaveFrame
) => {
  const { width, height, scale, origin, duration, radius } = frame;
  const context = prepareCanvas(canvas, width, height);
  if (!context) return;
  const drawPart = (
    { from, to }: { from: number; to: number },
    [color, waveColor]: [string, string],
    corners: number
  ) => {
    context.save();
    context.beginPath();
    context.roundRect(from, 0, to - from, height, corners);
    context.clip();
    context.fillStyle = color;
    context.fillRect(0, 0, width, height);
    context.fillStyle = waveColor;
    drawBars(context, {
      levelAt: (time) => detailedLevel(frame, time, BAR_PITCH / scale),
      scale,
      origin,
      duration,
      middle: height - VIDEO_WAVE_BOTTOM - VIDEO_WAVE_HEIGHT / 2,
      maxHeight: VIDEO_WAVE_HEIGHT,
      minHeight: 2,
      isGrounded: true,
      // La primera puede asomar solo por un lado.
      from: Math.max(from, -BAR_PITCH),
      to: Math.min(to, width),
    });
    context.restore();
  };

  if (frame.isSelected) {
    drawPart(
      { from: origin, to: origin + duration * scale },
      [colors.rest, colors.restWave],
      radius
    );
  }
  drawPart(
    frame,
    [colors.bar, colors.wave],
    // Seleccionada, las esquinas las pone el marco.
    frame.isSelected ? 0 : radius
  );
};
