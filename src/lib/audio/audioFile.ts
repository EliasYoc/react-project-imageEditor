import {
  ADTS,
  AudioBufferSink,
  AudioSampleSink,
  BlobSource,
  FLAC,
  Input,
  MATROSKA,
  MP3,
  MP4,
  OGG,
  QTFF,
  UnsupportedInputFormatError,
  WAVE,
  WEBM,
  type WrappedAudioBuffer,
} from "mediabunny";
import {
  applyGainEnvelope,
  gainEnvelope,
  type GainShape,
} from "./gainEnvelope";
import { createBandMeter } from "./bandMeter";
import { createPeakMeter } from "./peaks";

/*
 * Lee archivos de audio con mediabunny. Como `encodeVideo.ts`, se carga bajo
 * demanda (con `import()`): mediabunny va en su propio trozo de JavaScript,
 * que solo se descarga al usar audio o exportar un video. No lo reexportes
 * desde un `index.ts` ni lo importes de forma estática.
 */

/** Los formatos de audio habituales, y el sonido de un MP4, MOV o WebM. */
const AUDIO_FORMATS = [MP3, MP4, QTFF, WAVE, OGG, ADTS, FLAC, WEBM, MATROSKA];

/**
 * La frecuencia del trozo preparado (`renderAudioWindow`). La de 48 kHz es la
 * que admite cualquier códec del MP4: Opus no admite 44,1 kHz.
 */
export const OUTPUT_SAMPLE_RATE = 48_000;

/**
 * Una entrada por archivo, que se reutiliza: escuchar el trozo, moverlo y
 * exportarlo vuelven a leer el mismo archivo, y mediabunny ya sabe dónde está
 * cada parte.
 */
const inputs = new WeakMap<File, Input>();
const inputFor = (file: File) => {
  let input = inputs.get(file);
  if (!input) {
    input = new Input({ source: new BlobSource(file), formats: AUDIO_FORMATS });
    inputs.set(file, input);
  }
  return input;
};

const audioTrackOf = async (file: File) => {
  const track = await inputFor(file).getPrimaryAudioTrack();
  if (!track) throw new Error("El archivo no tiene sonido");
  return track;
};

export type AudioInfo =
  | {
      status: "ok";
      /** Segundos. */
      duration: number;
      title: string | null;
      artist: string | null;
      cover: Blob | null;
    }
  /** No tiene pista de sonido, o no dura nada. */
  | { status: "noAudio" }
  /** No es un formato que se pueda leer, o el navegador no decodifica su códec. */
  | { status: "unsupported" };

/** Lo primero que se mira al elegir un archivo: si se puede usar y sus datos. */
export const readAudioInfo = async (file: File): Promise<AudioInfo> => {
  const input = inputFor(file);
  try {
    const track = await input.getPrimaryAudioTrack();
    if (!track) return { status: "noAudio" };
    if (!(await track.canDecode())) return { status: "unsupported" };
    const [duration, tags] = await Promise.all([
      track.computeDuration(),
      input.getMetadataTags(),
    ]);
    if (!(duration > 0)) return { status: "noAudio" };
    const image =
      tags.images?.find(({ kind }) => kind === "coverFront") ??
      tags.images?.[0];
    return {
      status: "ok",
      duration,
      title: tags.title?.trim() || null,
      artist: tags.artist?.trim() || null,
      cover: image
        ? new Blob([image.data.slice()], { type: image.mimeType })
        : null,
    };
  } catch (error) {
    if (error instanceof UnsupportedInputFormatError) {
      return { status: "unsupported" };
    }
    throw error;
  }
};

/** Lo que se guarda del sonido al leer el archivo entero. */
export interface AudioWaveform {
  /** La energía de cada medio segundo: la onda (ver `createPeakMeter`). */
  peaks: Float32Array;
  /** Los graves, medios y agudos en cada momento (ver `createBandMeter`). */
  bandLevels: Uint8Array;
}

interface ReadWaveformOptions {
  /** Lo que dura el audio (`readAudioInfo`). */
  duration: number;
  /** Con la onda a medias, cada cuarto de segundo, para dibujarla mientras. */
  onProgress: (peaks: Float32Array) => void;
  /** Al abortarla, deja de leer y devuelve null. */
  signal: AbortSignal;
}

/** Cada cuánto se avisa del avance de la onda, en milisegundos. */
const PROGRESS_INTERVAL = 250;

/**
 * La onda del audio entero y lo que mueve las barras de la Píldora: lo
 * decodifica de principio a fin, trozo a trozo, sin guardar las muestras.
 */
export const readAudioWaveform = async (
  file: File,
  { duration, onProgress, signal }: ReadWaveformOptions
): Promise<AudioWaveform | null> => {
  const meter = createPeakMeter(duration);
  const bandMeter = createBandMeter(duration);
  const sink = new AudioSampleSink(await audioTrackOf(file));
  let channels: Float32Array[] = [];
  let reportedAt = performance.now();

  for await (const sample of sink.samples()) {
    try {
      // Salir del bucle cierra el decodificador.
      if (signal.aborted) return null;
      const frames = sample.numberOfFrames;
      if (
        channels.length !== sample.numberOfChannels ||
        channels[0].length < frames
      ) {
        channels = Array.from(
          { length: sample.numberOfChannels },
          () => new Float32Array(frames)
        );
      }
      const used = channels.map((channel, planeIndex) => {
        const data = channel.subarray(0, frames);
        sample.copyTo(data, { planeIndex, format: "f32-planar" });
        return data;
      });
      meter.add(used, sample.timestamp, sample.sampleRate);
      bandMeter.add(used, sample.timestamp, sample.sampleRate);
    } finally {
      sample.close();
    }
    const now = performance.now();
    if (now - reportedAt > PROGRESS_INTERVAL) {
      reportedAt = now;
      onProgress(meter.peaks());
    }
  }
  return { peaks: meter.peaks(), bandLevels: bandMeter.levels() };
};

/** Un tramo del audio con su volumen (ver `GainShape`). */
export interface AudioWindow extends GainShape {
  /** Dónde empieza, en segundos del archivo. */
  start: number;
}

/**
 * Junta los trozos decodificados en un solo buffer, a la frecuencia del
 * archivo. Devuelve también `start`, el segundo del archivo donde empieza.
 */
const joinPieces = (
  context: BaseAudioContext,
  pieces: WrappedAudioBuffer[]
) => {
  const [first] = pieces;
  const last = pieces[pieces.length - 1];
  const { sampleRate, numberOfChannels } = first.buffer;
  const length = Math.round(
    (last.timestamp + last.buffer.duration - first.timestamp) * sampleRate
  );
  const joined = context.createBuffer(numberOfChannels, length, sampleRate);
  for (const { buffer, timestamp } of pieces) {
    const offset = Math.round((timestamp - first.timestamp) * sampleRate);
    const room = Math.max(0, Math.min(buffer.length, length - offset));
    for (let channel = 0; channel < numberOfChannels; channel++) {
      joined.copyToChannel(
        buffer.getChannelData(channel).subarray(0, room),
        channel,
        offset
      );
    }
  }
  return { joined, start: first.timestamp };
};

/**
 * El tramo `window` del archivo, listo para sonar o para el MP4: a 48 kHz,
 * en estéreo (o mono si el original lo es) y con su volumen y sus fundidos.
 * Solo decodifica ese tramo: 60 s ocupan unos 23 MB.
 */
export const renderAudioWindow = async (
  file: File,
  window: AudioWindow
): Promise<AudioBuffer> => {
  const track = await audioTrackOf(file);
  const pieces: WrappedAudioBuffer[] = [];
  const sink = new AudioBufferSink(track);
  for await (const piece of sink.buffers(
    window.start,
    window.start + window.length
  )) {
    pieces.push(piece);
  }

  const context = new OfflineAudioContext(
    Math.min(2, track.numberOfChannels),
    Math.max(1, Math.round(window.length * OUTPUT_SAMPLE_RATE)),
    OUTPUT_SAMPLE_RATE
  );
  if (pieces.length > 0) {
    const { joined, start } = joinPieces(context, pieces);
    const source = context.createBufferSource();
    source.buffer = joined;
    const gain = context.createGain();
    applyGainEnvelope(gain.gain, gainEnvelope(window));
    source.connect(gain).connect(context.destination);
    // El primer trozo suele empezar un poco antes del tramo: se salta eso.
    source.start(
      Math.max(0, start - window.start),
      Math.max(0, window.start - start)
    );
  }
  // El contexto pasa el audio a 48 kHz y a dos canales como mucho.
  return context.startRendering();
};
