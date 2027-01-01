import type { AudioWindow } from "../../lib/audio/audioFile";
import type { AudioClip } from "./types";

/**
 * El trozo más corto que se puede elegir, en segundos. Un audio que dura
 * esto o menos se usa entero.
 */
export const MIN_CLIP_SECONDS = 15;
/** El trozo más largo que se puede elegir, en segundos. */
export const MAX_CLIP_SECONDS = 60;
/**
 * Fundido al final de un trozo que corta el audio antes de que acabe, para
 * que no termine de golpe. Si el trozo llega al final del archivo, ya acaba
 * como el original y no lleva.
 */
export const FADE_OUT_SECONDS = 1;
/**
 * Fundido al principio de un trozo que no empieza en el segundo 0. Tan corto
 * que no se oye: solo quita el chasquido de cortar la onda a media subida.
 */
export const FADE_IN_SECONDS = 0.01;
/**
 * Lo que puede durar como mucho el archivo, en segundos. Para dibujar su
 * onda hay que decodificarlo entero, y en un móvil eso tarda unos segundos
 * por cada pocos minutos de audio.
 */
export const MAX_AUDIO_SECONDS = 20 * 60;

/** Lo que se lee del archivo al elegirlo (ver `createAudioClip`). */
export type AudioFileInfo = Pick<
  AudioClip,
  "file" | "title" | "artist" | "cover" | "duration"
>;

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

/** Un audio tan corto que se usa entero, sin elegir un trozo. */
export const isWholeAudio = (duration: number) => duration <= MIN_CLIP_SECONDS;

/**
 * El audio recién elegido: el trozo más largo desde el principio (o el audio
 * entero si dura menos), a todo volumen y sin su onda, que se lee después.
 */
export const createAudioClip = (info: AudioFileInfo): AudioClip => ({
  ...info,
  start: 0,
  length: Math.min(info.duration, MAX_CLIP_SECONDS),
  startsAt: 0,
  volume: 1,
  peaks: null,
  bandLevels: null,
});

/** El trozo empezando en `start`, sin salirse del audio. */
export const moveClip = (clip: AudioClip, start: number): AudioClip => ({
  ...clip,
  start: clamp(start, 0, clip.duration - clip.length),
});

/**
 * El trozo con otra duración, sin mover su inicio: entre 15 y 60 s y sin
 * pasar del final del audio. Un audio corto no cambia (se usa entero).
 */
export const resizeClip = (clip: AudioClip, length: number): AudioClip =>
  isWholeAudio(clip.duration)
    ? clip
    : {
        ...clip,
        length: clamp(
          length,
          MIN_CLIP_SECONDS,
          Math.min(MAX_CLIP_SECONDS, clip.duration - clip.start)
        ),
      };

/**
 * Los fundidos del trozo, en segundos: de entrada solo si no empieza en el 0,
 * y de salida solo si acaba antes que el audio. En un trozo muy corto (en un
 * video puede durar 1 s), el de salida ocupa como mucho su última cuarta parte.
 */
export const fadesFor = ({ start, length, duration }: AudioClip) => ({
  fadeIn: start > 0 ? FADE_IN_SECONDS : 0,
  // Medio milisegundo de margen: el inicio puede venir de un arrastre y no
  // dar justo el final por los decimales.
  fadeOut:
    start + length < duration - 0.0005
      ? Math.min(FADE_OUT_SECONDS, length / 4)
      : 0,
});

/**
 * El tramo del archivo que suena, con el volumen del documento y los
 * fundidos: lo que prepara `renderAudioWindow`.
 */
export const clipWindow = (clip: AudioClip): AudioWindow => ({
  start: clip.start,
  length: clip.length,
  volume: clip.volume,
  ...fadesFor(clip),
});
