import { toast } from "../../../components/ui/Toast";
import {
  MAX_AUDIO_SECONDS,
  createAudioClip,
  isWholeAudio,
  moveClip,
} from "../../../editor/model/audioClip";
import { editorStore } from "../../../editor/store/editorStore";
import { loudestStart } from "../../../lib/audio/peaks";
import { AUDIO_FILE_ERRORS } from "../constants/audioFiles";
import { audioPanelStore } from "../stores/audioPanelStore";
import { loadWaveform } from "./waveform";

/** El nombre del archivo sin la extensión: el título si no trae uno. */
const titleFromName = (name: string) => name.replace(/\.[^.]+$/, "") || name;

/**
 * Pone el audio elegido en el documento (un paso del historial) y abre su
 * panel. El archivo se comprueba aquí, una vez: si no se puede usar, sale un
 * aviso y el documento no cambia. Al terminar de leer la onda, el audio la
 * guarda y el trozo pasa a la parte más fuerte, dentro del mismo paso.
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

  const clip = createAudioClip({
    file,
    title: info.title ?? titleFromName(file.name),
    artist: info.artist,
    cover: info.cover,
    duration: info.duration,
  });
  editorStore.getState().setAudio(clip);
  audioPanelStore.getState().setIsOpen(true);

  const peaks = await loadWaveform(file, clip.duration);
  if (!peaks) return;
  const read = { ...clip, peaks };
  const { completeAudio, addAudioPeaks } = editorStore.getState();
  completeAudio(
    clip,
    isWholeAudio(clip.duration)
      ? read
      : moveClip(read, loudestStart(peaks, clip.length, clip.duration))
  );
  // Si el usuario ya lo había movido, su trozo también se queda con la onda.
  addAudioPeaks(file, peaks);
};
