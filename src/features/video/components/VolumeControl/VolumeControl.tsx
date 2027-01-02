import { useEffect, useId, type KeyboardEvent } from "react";
import { IconButton } from "../../../../components/ui/Button";
import { SliderBar } from "../../../../components/ui/SliderBar";
import { volumeIconFor } from "../../../../components/ui/volumeIcon";
import { unlockWebAudio } from "../../../../editor/stage/videoVolume";
import {
  editorStore,
  useEditorStore,
} from "../../../../editor/store/editorStore";
import {
  selectAudio,
  selectVideoClip,
} from "../../../../editor/store/selectors";
import { setVolumeOpen, useIsVolumeOpen } from "../../stores/volumeStore";
import VolumeMixer from "../VolumeMixer/VolumeMixer";
import styles from "./VolumeControl.module.css";

const setVideoVolume = (volume: number) => {
  const state = editorStore.getState();
  const clip = selectVideoClip(state);
  if (clip) state.setVideoClip({ ...clip, volume }, "video-volume");
};

const setAudioVolume = (volume: number) => {
  const { audio, setAudio } = editorStore.getState();
  if (audio) setAudio({ ...audio, volume }, "audio-volume");
};

/**
 * Bajar el volumen obliga a volver a codificar el sonido al exportar. Donde el
 * navegador no sabe (Safari anterior al 26), el video saldría sin sonido: solo
 * se puede dejar como está o quitar, que no lo codifican.
 */
const canEncodeSound = () => "AudioEncoder" in globalThis;

/**
 * El botón redondo del volumen, encima de la tira del video: abre su slider al
 * lado o, si el navegador solo puede quitar el sonido, lo quita y lo devuelve.
 * Con un audio, abre los dos volúmenes encima (`VolumeMixer`). Son del
 * documento: el video exportado los lleva.
 */
const VolumeControl = () => {
  const volume = useEditorStore((state) => selectVideoClip(state)?.volume ?? 1);
  /** Null sin audio. */
  const audioVolume = useEditorStore(
    (state) => selectAudio(state)?.volume ?? null
  );
  const isOpen = useIsVolumeOpen();
  const sliderId = useId();
  const percent = Math.round(volume * 100);
  const isMuted = volume === 0;
  const hasSlider = canEncodeSound();

  // Se cierra al salir de la sección y al poner o quitar el audio: en un móvil,
  // el slider del video solo taparía «Deshacer».
  const hasAudio = audioVolume !== null;
  useEffect(() => () => setVolumeOpen(false), [hasAudio]);

  if (!hasSlider) {
    return (
      <div className={styles.control}>
        <IconButton
          icon={volumeIconFor(volume)}
          size="sm"
          aria-label={isMuted ? "Activar el sonido" : "Silenciar"}
          tooltipSide="top"
          onClick={() => setVideoVolume(isMuted ? 1 : 0)}
        />
      </div>
    );
  }

  const toggleSlider = () => {
    if (!isOpen) unlockWebAudio();
    setVolumeOpen(!isOpen);
  };

  const closeOnEscape = (event: KeyboardEvent) => {
    if (event.key !== "Escape" || !isOpen) return;
    event.stopPropagation();
    setVolumeOpen(false);
  };

  if (audioVolume !== null) {
    const audioPercent = Math.round(audioVolume * 100);
    return (
      <div className={styles.control} onKeyDown={closeOnEscape}>
        <IconButton
          className={styles.button}
          icon={volumeIconFor(Math.max(volume, audioVolume))}
          size="sm"
          aria-label={`Volumen: video ${percent} %, audio ${audioPercent} %`}
          aria-expanded={isOpen}
          aria-controls={sliderId}
          tooltipSide="top"
          onClick={toggleSlider}
        />
        <VolumeMixer
          id={sliderId}
          isOpen={isOpen}
          video={{ volume, onChange: setVideoVolume }}
          audio={{ volume: audioVolume, onChange: setAudioVolume }}
        />
      </div>
    );
  }

  return (
    <div
      className={styles.control}
      // Al lado de los demás botones no cabe en un móvil (ver `PlayerControls`).
      data-open-aside={isOpen || undefined}
      onKeyDown={closeOnEscape}
    >
      <IconButton
        icon={volumeIconFor(volume)}
        size="sm"
        aria-label={`Volumen: ${percent} %`}
        aria-expanded={isOpen}
        aria-controls={sliderId}
        tooltipSide="top"
        onClick={toggleSlider}
      />
      <div
        id={sliderId}
        className={styles.slider}
        data-open={isOpen || undefined}
      >
        <SliderBar
          className={styles.bar}
          label="Volumen"
          value={percent}
          min={0}
          max={100}
          valueText={`${percent} %`}
          onChange={(next) => setVideoVolume(next / 100)}
        />
        <output className={styles.value}>{percent} %</output>
      </div>
    </div>
  );
};

export default VolumeControl;
