import { Music, Pause, Play } from "lucide-react";
import { useEffect } from "react";
import type { AudioClip } from "../../../../editor/model/types";
import { useEditorStore } from "../../../../editor/store/editorStore";
import { selectAudio } from "../../../../editor/store/selectors";
import {
  audioPanelStore,
  useAudioPanelStore,
} from "../../stores/audioPanelStore";
import {
  pausePreview,
  playClip,
  stopPreview,
  unlockPreview,
  usePreviewStatus,
} from "../../utils/audioPreview";
import styles from "./AudioChip.module.css";

/** La píldora a la vista: solo está montada mientras se ve. */
const AudioChipControls = ({ audio }: { audio: AudioClip }) => {
  const setIsPanelOpen = useAudioPanelStore((state) => state.setIsOpen);
  const status = usePreviewStatus();
  const isPlaying = status === "playing";

  // Si el audio cambia (deshacer, otro documento) o la píldora se va, se
  // para. Al abrir el panel, el contexto sigue despierto: allí vuelve a sonar.
  useEffect(
    () => () => {
      if (audioPanelStore.getState().isOpen) pausePreview();
      else stopPreview();
    },
    [audio]
  );

  const openPanel = () => {
    unlockPreview();
    setIsPanelOpen(true);
  };

  const togglePlay = () => {
    if (isPlaying) {
      stopPreview();
      return;
    }
    unlockPreview();
    void playClip(audio);
  };

  return (
    <div className={styles.chip}>
      <button
        type="button"
        className={styles.title}
        aria-label={`Abrir el audio: ${audio.title}`}
        onClick={openPanel}
      >
        <Music aria-hidden="true" />
        <span className={styles.titleText}>{audio.title}</span>
      </button>
      <button
        type="button"
        className={styles.play}
        aria-label={isPlaying ? "Pausar" : "Reproducir"}
        aria-busy={status === "preparing" || undefined}
        onClick={togglePlay}
      >
        {isPlaying ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}
      </button>
    </div>
  );
};

/**
 * La píldora del audio, bajo la cabecera: dice que el documento tiene audio,
 * abre su panel (el título) y deja escucharlo sin abrirlo (▶). Con el panel
 * abierto no sale. No es parte del documento: no sale al exportar.
 */
const AudioChip = () => {
  const audio = useEditorStore(selectAudio);
  const isPanelOpen = useAudioPanelStore((state) => state.isOpen);
  return audio && !isPanelOpen ? <AudioChipControls audio={audio} /> : null;
};

export default AudioChip;
