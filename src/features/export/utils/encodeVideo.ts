import {
  AudioBufferSource,
  AudioSample,
  BlobSource,
  BufferTarget,
  CanvasSource,
  Conversion,
  type ConversionAudioOptions,
  ConversionCanceledError,
  getFirstEncodableAudioCodec,
  getFirstEncodableVideoCodec,
  Input,
  MATROSKA,
  MP4,
  Mp4OutputFormat,
  Output,
  QTFF,
  QUALITY_HIGH,
  StreamTarget,
  WEBM,
} from "mediabunny";
import type { Size } from "../../../editor/model/types";
import type { ScratchFile } from "../../../lib/scratchFiles";
import type { DrawBackground } from "./documentCompositor";

/*
 * Uno de los dos archivos que importan mediabunny, con `lib/audio/audioFile.ts`.
 * Los dos se cargan bajo demanda (ver `exportVideo.ts`): así la biblioteca
 * va en su propio trozo de JavaScript (`mediabunny-*.js`, ver
 * vite.config.js), que solo se descarga al usar audio o exportar un video.
 * No lo reexportes desde un `index.ts` ni lo importes de forma estática.
 */

/** Solo los formatos de los videos habituales: MP4, MOV, WebM y MKV. */
const VIDEO_FORMATS = [MP4, QTFF, WEBM, MATROSKA];

/**
 * Cuántos fotogramas del principio se miran para saber los fps (los mismos
 * que mira mediabunny al convertir): con eso basta, y recorrer todos
 * tardaría en un video largo.
 */
const FRAME_RATE_SAMPLE_SIZE = 256;

/**
 * Los fotogramas por segundo del video, de media, o null si no tiene imagen.
 * Solo lee los datos de los primeros fotogramas, sin decodificarlos.
 */
export const readFrameRate = async (file: File): Promise<number | null> => {
  const input = new Input({
    source: new BlobSource(file),
    formats: VIDEO_FORMATS,
  });
  try {
    const track = await input.getPrimaryVideoTrack();
    if (!track) return null;
    const { averagePacketRate } = await track.computePacketStats(
      FRAME_RATE_SAMPLE_SIZE
    );
    // Con un solo fotograma, la media sale infinita.
    return Number.isFinite(averagePacketRate) && averagePacketRate > 0
      ? averagePacketRate
      : null;
  } finally {
    input.dispose();
  }
};

export interface EncodeVideoOptions {
  /** El video original: se lee por partes, sin cargarlo entero en memoria. */
  file: File;
  /** Tamaño del video de salida (lados pares: lo exige H.264). */
  size: Size;
  /**
   * Fotogramas por segundo del video de salida, o null para dejar los del
   * original tal cual (también si su ritmo es variable).
   */
  frameRate: number | null;
  /** El trozo que se exporta, en segundos del original, o null: entero. */
  trim: { start: number; end: number } | null;
  /** Volumen del sonido, de 0 (sale sin sonido) a 1 (como el original). */
  volume: number;
  /**
   * Compone un fotograma: `drawBackground` pinta el fotograma original y el
   * resultado lleva encima el resto del documento, con los GIFs en el
   * fotograma del segundo `seconds` del MP4 (0 es el principio del trozo).
   */
  renderFrame: (
    drawBackground: DrawBackground,
    seconds: number
  ) => Promise<CanvasImageSource>;
  /** Avance de 0 a 1. */
  onProgress: (progress: number) => void;
  /** Al abortarla, la exportación se cancela. */
  signal: AbortSignal;
  /**
   * Dónde se escribe el MP4: un archivo del disco (ver `videoExportFile.ts`)
   * o, con null, la memoria.
   */
  destination: ScratchFile | null;
}

export type EncodeVideoResult =
  /** `hasLostSound`: el video tenía sonido y no se pudo conservar. */
  | { status: "done"; blob: Blob; hasLostSound: boolean }
  | { status: "canceled" }
  /** El navegador no puede decodificar este video o codificar el MP4. */
  | { status: "unsupported" };

const MP4_TYPE = "video/mp4";

/**
 * Dónde escribe mediabunny el MP4 y cómo se lee al terminar.
 *
 * - **En un archivo del disco:** sin Fast Start (los datos del video van al
 *   final del archivo). Con Fast Start en un archivo habría que reservar
 *   sitio al principio calculando cuántos fotogramas tendrá, y en un video de
 *   ritmo variable el cálculo puede quedarse corto y hacer fallar la
 *   exportación justo al final. Los reproductores lo abren igual.
 * - **En memoria:** con Fast Start, que ahí no cuesta nada.
 */
const createOutput = (destination: ScratchFile | null) => {
  if (destination) {
    return {
      output: new Output({
        format: new Mp4OutputFormat({ fastStart: false }),
        // Trozos de 16 MB: menos escrituras en el disco.
        target: new StreamTarget(destination.writable, { chunked: true }),
      }),
      readFile: destination.read,
    };
  }
  const target = new BufferTarget();
  return {
    output: new Output({ format: new Mp4OutputFormat(), target }),
    readFile: async () => {
      if (!target.buffer)
        throw new Error("La exportación no dejó ningún archivo");
      return new Blob([target.buffer], { type: MP4_TYPE });
    },
  };
};

/** El mismo tramo de sonido, más bajo. */
const withVolume = (sample: AudioSample, volume: number) => {
  const { numberOfFrames, numberOfChannels, sampleRate, timestamp } = sample;
  const data = new Float32Array(numberOfFrames * numberOfChannels);
  sample.copyTo(data, { planeIndex: 0, format: "f32" });
  for (let index = 0; index < data.length; index++) data[index] *= volume;
  return new AudioSample({
    data,
    format: "f32",
    numberOfChannels,
    sampleRate,
    timestamp,
  });
};

/** Qué se hace con el sonido del original (ver `encodeVideo`, «Sonido»). */
const audioOptionsFor = (volume: number): ConversionAudioOptions => {
  if (volume === 0) return { discard: true };
  if (volume === 1) return {};
  return {
    quality: QUALITY_HIGH,
    process: (sample) => withVolume(sample, volume),
  };
};

/**
 * Vuelve a codificar el video en MP4, pasando cada fotograma por
 * `renderFrame` (que le pone el dibujo encima).
 *
 * mediabunny lee el archivo, decodifica y codifica con WebCodecs (el
 * codificador del propio navegador, normalmente por hardware) y escribe el
 * MP4. Va tan rápido como el equipo pueda, no a la velocidad del video, y
 * pasa por TODOS los fotogramas, con sus tiempos originales (salvo con
 * `frameRate`, ver abajo).
 *
 * - **Fotogramas por segundo:** con `frameRate`, mediabunny deja un fotograma
 *   por cada hueco de ese ritmo antes de componerlo: a menos fps, menos
 *   fotogramas que componer.
 * - **Trozo:** con `trim`, el MP4 empieza en su principio, aunque caiga entre
 *   dos fotogramas clave: todos se vuelven a codificar.
 * - **Sonido:** se copia tal cual cuando el MP4 admite su códec (AAC, el de
 *   casi todos los teléfonos), también con `trim`. Si no lo admite, o si lleva
 *   otro `volume`, se vuelve a codificar; con `volume` 0 no hay sonido.
 * - **Giro:** los videos de teléfono suelen guardarse tumbados, con una nota
 *   de "girar 90°". Aquí cada fotograma llega ya derecho y la salida no lleva
 *   esa nota (`allowTransformationMetadata: false`).
 * - **Formato:** H.264 si el navegador puede codificarlo; si no, otro códec
 *   que quepa en un MP4 (lo elige mediabunny).
 * - **Memoria:** el MP4 se escribe en `destination`, un archivo del disco,
 *   si el navegador deja. Si no, se arma entero en memoria, y por eso allí la
 *   duración máxima al abrir un video es más corta.
 */
export const encodeVideo = async ({
  file,
  size,
  frameRate,
  trim,
  volume,
  renderFrame,
  onProgress,
  signal,
  destination,
}: EncodeVideoOptions): Promise<EncodeVideoResult> => {
  const input = new Input({
    source: new BlobSource(file),
    formats: VIDEO_FORMATS,
  });
  const { output, readFile } = createOutput(destination);

  const conversion = await Conversion.init({
    input,
    output,
    // La imagen y el sonido principales (un MP4 normal no lleva más).
    tracks: "primary",
    video: {
      allowTransformationMetadata: false,
      processedWidth: size.width,
      processedHeight: size.height,
      frameRate: frameRate ?? undefined,
      process: (sample) =>
        renderFrame(
          (ctx, { width, height }) => sample.draw(ctx, 0, 0, width, height),
          sample.timestamp
        ),
    },
    audio: audioOptionsFor(volume),
    trim: trim ?? undefined,
    // Lo que no se pueda convertir se comprueba justo debajo.
    showWarnings: false,
  });

  const discarded = conversion.discardedTracks.map(({ track }) => track);
  if (!conversion.isValid || discarded.some((track) => track.isVideoTrack())) {
    return { status: "unsupported" };
  }
  if (signal.aborted) return { status: "canceled" };

  conversion.onProgress = onProgress;
  const cancel = () => void conversion.cancel();
  signal.addEventListener("abort", cancel);
  try {
    await conversion.execute();
  } catch (error) {
    // mediabunny cierra el archivo al cancelar, pero sin esperar: se espera
    // aquí, para que quien lo borre después lo encuentre ya cerrado.
    await output.cancel().catch(() => {});
    if (error instanceof ConversionCanceledError) return { status: "canceled" };
    throw error;
  } finally {
    signal.removeEventListener("abort", cancel);
  }

  return {
    status: "done",
    blob: await readFile(),
    // Sin sonido porque se pidió así no es haberlo perdido.
    hasLostSound: volume > 0 && discarded.some((track) => track.isAudioTrack()),
  };
};

export interface EncodeFramesOptions {
  /** Tamaño del video (lados pares: lo exige H.264). */
  size: Size;
  /** Duración, en segundos. */
  duration: number;
  /** Fotogramas por segundo. */
  frameRate: number;
  /**
   * Compone el fotograma del segundo `seconds`. Devuelve SIEMPRE el mismo
   * canvas, del tamaño `size`: es lo que lee `CanvasSource`.
   */
  renderFrame: (seconds: number) => Promise<HTMLCanvasElement>;
  /** Avance de 0 a 1. */
  onProgress: (progress: number) => void;
  /** Al abortarla, la exportación se cancela. */
  signal: AbortSignal;
  /**
   * El sonido, ya preparado (`renderAudioWindow`): empieza con el video y
   * dura lo mismo.
   */
  audio?: AudioBuffer;
}

/** Los códecs de sonido para el MP4, por orden: AAC, y si no, Opus. */
const AUDIO_CODECS = ["aac", "opus"] as const;
/** El sonido se añade en trozos de este largo, en segundos. */
const AUDIO_CHUNK_SECONDS = 1;

/** El trozo de `buffer` que empieza en el segundo `from` y dura `seconds`. */
const sliceAudio = (buffer: AudioBuffer, from: number, seconds: number) => {
  const start = Math.round(from * buffer.sampleRate);
  const end = Math.min(
    buffer.length,
    Math.round((from + seconds) * buffer.sampleRate)
  );
  const slice = new AudioBuffer({
    length: end - start,
    numberOfChannels: buffer.numberOfChannels,
    sampleRate: buffer.sampleRate,
  });
  for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
    slice.copyToChannel(
      buffer.getChannelData(channel).subarray(start, end),
      channel
    );
  }
  return slice;
};

/**
 * La pista de sonido del MP4, o null si el navegador no sabe codificar ni
 * AAC ni Opus (Safari 18 o anterior): entonces el video sale sin sonido.
 */
const createAudioTrack = async (audio: AudioBuffer) => {
  const supported = new Mp4OutputFormat().getSupportedAudioCodecs();
  const codec = await getFirstEncodableAudioCodec(
    AUDIO_CODECS.filter((candidate) => supported.includes(candidate)),
    {
      numberOfChannels: audio.numberOfChannels,
      sampleRate: audio.sampleRate,
      quality: QUALITY_HIGH,
    }
  );
  if (!codec) return null;
  const source = new AudioBufferSource({ codec, quality: QUALITY_HIGH });
  let addedSeconds = 0;
  return {
    source,
    /**
     * Añade el sonido hasta el segundo `until`, en trozos: así el sonido y
     * los fotogramas avanzan juntos y el MP4 no espera a una de las pistas.
     */
    addUntil: async (until: number) => {
      const end = Math.min(until, audio.duration);
      while (addedSeconds < end - 1e-6) {
        const seconds = Math.min(AUDIO_CHUNK_SECONDS, end - addedSeconds);
        await source.add(sliceAudio(audio, addedSeconds, seconds));
        addedSeconds += seconds;
      }
    },
  };
};

/**
 * Crea un MP4 con los fotogramas que compone `renderFrame`: el video de un
 * lienzo o una foto con GIFs o con audio. Como `encodeVideo`, va tan rápido
 * como el equipo pueda y el MP4 se arma en memoria.
 *
 * El códec es el primero que el navegador sepa codificar en un MP4 a ese
 * tamaño (normalmente H.264). Con `audio`, lleva sonido en AAC u Opus; si
 * el navegador no sabe codificar ninguno, sale sin sonido (`hasLostSound`).
 */
export const encodeFrames = async ({
  size,
  duration,
  frameRate,
  renderFrame,
  onProgress,
  signal,
  audio,
}: EncodeFramesOptions): Promise<EncodeVideoResult> => {
  const format = new Mp4OutputFormat();
  const codec = await getFirstEncodableVideoCodec(
    format.getSupportedVideoCodecs(),
    { ...size, quality: QUALITY_HIGH }
  );
  if (!codec) return { status: "unsupported" };
  const audioTrack = audio ? await createAudioTrack(audio) : null;

  // Dura un par de minutos como mucho (diez notificaciones largas): cabe en
  // memoria.
  const { output, readFile } = createOutput(null);
  const frameCount = Math.round(duration * frameRate);
  // `CanvasSource` necesita el canvas al crearse: llega con el primer fotograma.
  let source: CanvasSource | null = null;
  try {
    for (let index = 0; index < frameCount; index++) {
      if (signal.aborted) {
        await output.cancel();
        return { status: "canceled" };
      }
      const seconds = index / frameRate;
      const canvas = await renderFrame(seconds);
      if (!source) {
        source = new CanvasSource(canvas, { codec, quality: QUALITY_HIGH });
        output.addVideoTrack(source, { frameRate });
        if (audioTrack) output.addAudioTrack(audioTrack.source);
        await output.start();
      }
      // El sonido va hasta un trozo por delante del fotograma.
      await audioTrack?.addUntil(seconds + AUDIO_CHUNK_SECONDS);
      await source.add(seconds, 1 / frameRate);
      onProgress((index + 1) / frameCount);
    }
    await audioTrack?.addUntil(duration);
    await output.finalize();
  } catch (error) {
    // Se suelta el codificador; el error que importa es el primero.
    await output.cancel().catch(() => {});
    throw error;
  }

  return {
    status: "done",
    blob: await readFile(),
    hasLostSound: audio !== undefined && audioTrack === null,
  };
};
