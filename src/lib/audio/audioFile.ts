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
import { limitPeaks } from "./limitPeaks";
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

/** El archivo tiene sonido y el navegador sabe decodificarlo. */
export const hasReadableSound = async (file: File) =>
  (await (await inputFor(file).getPrimaryAudioTrack())?.canDecode()) ?? false;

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

/** Un sonido de una mezcla: el tramo de un archivo y cuándo entra. */
export interface MixSource {
  file: File;
  window: AudioWindow;
  /** El segundo de la mezcla en el que empieza el tramo. */
  at: number;
}

/**
 * Cuánto se lee de más en cada parte, en segundos: pasar el sonido a 48 kHz
 * mira también la muestra siguiente.
 */
const READ_AHEAD_SECONDS = 0.05;

/**
 * Lee el tramo de `source` por partes y en orden, desde el segundo `mixStart`
 * de la mezcla, sin guardar lo que ya pasó. El decodificador no se reinicia
 * entre una y otra: se oiría.
 */
const createSourceReader = async (
  { file, window, at }: MixSource,
  mixStart: number
) => {
  const sink = new AudioBufferSink(await audioTrackOf(file));
  const envelope = gainEnvelope(window);
  const buffers = sink.buffers(
    window.start + Math.max(0, mixStart - at),
    window.start + window.length
  );
  let pieces: WrappedAudioBuffer[] = [];
  let isFinished = false;

  /** Los trozos del segundo `from` al `to` del archivo. */
  const readPieces = async (from: number, to: number) => {
    const endOf = ({ timestamp, duration }: WrappedAudioBuffer) =>
      timestamp + duration;
    pieces = pieces.filter((piece) => endOf(piece) > from);
    while (!isFinished && !pieces.some((piece) => endOf(piece) >= to)) {
      const { value, done } = await buffers.next();
      if (done) isFinished = true;
      else if (endOf(value) > from) pieces.push(value);
    }
    return pieces;
  };

  return {
    /** Lo pone en `context`, que es la mezcla del segundo `from` al `to`. */
    connect: async (context: BaseAudioContext, from: number, to: number) => {
      const start = Math.max(from, at);
      const end = Math.min(to, at + window.length);
      if (end <= start) return;
      const fileStart = window.start + start - at;
      const needed = await readPieces(
        fileStart,
        fileStart + end - start + READ_AHEAD_SECONDS
      );
      if (needed.length === 0) return;
      const { joined, start: joinedStart } = joinPieces(context, needed);
      const node = context.createBufferSource();
      node.buffer = joined;
      const gain = context.createGain();
      applyGainEnvelope(gain.gain, envelope, {
        from: start - at,
        when: start - from,
      });
      node.connect(gain).connect(context.destination);
      // Si el archivo no tiene sonido hasta más tarde, entra entonces.
      const delay = Math.max(0, joinedStart - fileStart);
      if (delay >= end - start) return;
      node.start(
        start - from + delay,
        Math.max(0, fileStart - joinedStart),
        end - start - delay
      );
    },
    stop: () => void buffers.return(undefined),
  };
};

/**
 * Mezcla uno o varios sonidos, por partes: un video de 20 minutos no
 * cabe entero en memoria. `render` da cada parte, a 48 kHz y en estéreo; hay
 * que pedirlas en orden, una detrás de otra, la primera desde `mixStart`.
 */
export const createSoundMix = async (sources: MixSource[], mixStart = 0) => {
  const readers = await Promise.all(
    sources.map((source) => createSourceReader(source, mixStart))
  );
  return {
    render: async (from: number, to: number) => {
      const context = new OfflineAudioContext(
        2,
        Math.max(1, Math.round((to - from) * OUTPUT_SAMPLE_RATE)),
        OUTPUT_SAMPLE_RATE
      );
      await Promise.all(
        readers.map((reader) => reader.connect(context, from, to))
      );
      const mixed = await context.startRendering();
      // Un sonido solo ya cabe: se queda como es.
      if (readers.length > 1) {
        for (let channel = 0; channel < mixed.numberOfChannels; channel++) {
          limitPeaks(mixed.getChannelData(channel));
        }
      }
      return mixed;
    },
    /** Suelta los decodificadores. */
    dispose: () => readers.forEach((reader) => reader.stop()),
  };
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
