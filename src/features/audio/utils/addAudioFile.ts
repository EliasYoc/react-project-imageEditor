import { toast } from "../../../components/ui/Toast";
import {
  MAX_AUDIO_SECONDS,
  createAudioClip,
  isWholeAudio,
  moveClip,
} from "../../../editor/model/audioClip";
import type { AudioClip } from "../../../editor/model/types";
import { fillVideo } from "../../../editor/model/videoAudio";
import { editorStore } from "../../../editor/store/editorStore";
import { selectVideo, selectVideoClip } from "../../../editor/store/selectors";
import { loudestStart } from "../../../lib/audio/peaks";
import { AUDIO_FILE_ERRORS } from "../constants/audioFiles";
import { loadWaveform } from "./waveform";

/** El nombre del archivo sin la extensión: el título si no trae uno. */
const titleFromName = (name: string) => name.replace(/\.[^.]+$/, "") || name;

/**
 * Dónde se pone un audio recién elegido: al principio del trozo del video o,
 * sin video, del documento. Con la onda ya leída, `start` es su parte más
 * fuerte; antes, su principio.
 */
const placeAudio = (audio: AudioClip) => {
  const state = editorStore.getState();
  const video = selectVideo(state);
  const clip = selectVideoClip(state);
  const loudest = (length: number) =>
    audio.peaks ? loudestStart(audio.peaks, length, audio.duration) : 0;
  if (video && clip) {
    return fillVideo(audio, loudest(Math.min(clip.length, audio.duration)), {
      clip,
      videoDuration: video.duration,
    });
  }
  return isWholeAudio(audio.duration)
    ? audio
    : moveClip(audio, loudest(audio.length));
};

/**
 * Pone el audio elegido en el documento (un paso del historial) y abre su
 * panel o, con un video, Reproductor, donde suena con él. El archivo se
 * comprueba aquí, una vez: si no se puede usar, sale un aviso y el documento
 * no cambia. Al terminar de leer la onda, el audio la guarda y el trozo pasa a
 * la parte más fuerte, dentro del mismo paso.
 */
export const addAudioFile = async (file: File) => {
  // Sin WebCodecs de audio (Safari 18 o anterior) no se puede leer ni
  // exportar el sonido.
  if (typeof AudioDecoder === "undefined") {
    toast.error(AUDIO_FILE_ERRORS.unsupportedBrowser);
    return;
  }
  const { readAudioInfo } = await import("../../../lib/audio/audioFile");
  const info = await readAudioInfo(file);
  if (info.status !== "ok") {
    toast.error(AUDIO_FILE_ERRORS[info.status]);
    return;
  }
  if (info.duration > MAX_AUDIO_SECONDS) {
    toast.error(AUDIO_FILE_ERRORS.tooLong);
    return;
  }

  const clip = placeAudio(
    createAudioClip({
      file,
      title: info.title ?? titleFromName(file.name),
      artist: info.artist,
      cover: info.cover,
      duration: info.duration,
    })
  );
  const state = editorStore.getState();
  state.setAudio(clip);
  if (selectVideo(state)) state.setMode("player");
  else state.startAudioEditing();

  const waveform = await loadWaveform(file, clip.duration);
  if (!waveform) return;
  const { completeAudio, addAudioWaveform } = editorStore.getState();
  completeAudio(clip, placeAudio({ ...clip, ...waveform }));
  // Si el usuario ya lo había movido, su trozo también se queda con la onda.
  addAudioWaveform(file, waveform);
};
