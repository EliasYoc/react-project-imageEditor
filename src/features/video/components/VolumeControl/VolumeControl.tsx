import { useEffect, useId, type KeyboardEvent } from "react";
import { IconButton } from "../../../../components/ui/Button";
import { SliderBar } from "../../../../components/ui/SliderBar";
import { volumeIconFor } from "../../../../components/ui/volumeIcon";
import type { VideoSource } from "../../../../editor/model/types";
import { unlockVideoVolume } from "../../../../editor/stage/videoVolume";
import {
  editorStore,
  useEditorStore,
} from "../../../../editor/store/editorStore";
import { selectVideoClip } from "../../../../editor/store/selectors";
import { setVolumeOpen, useIsVolumeOpen } from "../../stores/volumeStore";
import styles from "./VolumeControl.module.css";

const VOLUME_MERGE_KEY = "video-volume";

/**
 * Bajar el volumen obliga a volver a codificar el sonido al exportar. Donde el
 * navegador no sabe (Safari anterior al 26), el video saldría sin sonido: solo
 * se puede dejar como está o quitar, que no lo codifican.
 */
const canEncodeSound = () => "AudioEncoder" in globalThis;

/**
 * El botón redondo del volumen, encima de la tira del video: abre su slider al
 * lado o, si el navegador solo puede quitar el sonido, lo quita y lo devuelve.
 * El volumen es del documento: el video exportado lo lleva.
 */
const VolumeControl = ({ video: { element } }: { video: VideoSource }) => {
  const volume = useEditorStore((state) => selectVideoClip(state)?.volume ?? 1);
  const isOpen = useIsVolumeOpen();
  const sliderId = useId();
  const percent = Math.round(volume * 100);
  const isMuted = volume === 0;
  const hasSlider = canEncodeSound();

  // Al salir de la sección se cierra.
  useEffect(() => () => setVolumeOpen(false), []);

  const setVolume = (next: number) => {
    const state = editorStore.getState();
    const clip = selectVideoClip(state);
    if (!clip) return;
    state.setVideoClip({ ...clip, volume: next }, VOLUME_MERGE_KEY);
    unlockVideoVolume(element, next);
  };

  if (!hasSlider) {
    return (
      <div className={styles.control}>
        <IconButton
          icon={volumeIconFor(volume)}
          aria-label={isMuted ? "Activar el sonido" : "Silenciar"}
          tooltipSide="top"
          onClick={() => setVolume(isMuted ? 1 : 0)}
        />
      </div>
    );
  }

  const closeOnEscape = (event: KeyboardEvent) => {
    if (event.key !== "Escape" || !isOpen) return;
    event.stopPropagation();
    setVolumeOpen(false);
  };

  return (
    <div className={styles.control} onKeyDown={closeOnEscape}>
      <IconButton
        icon={volumeIconFor(volume)}
        aria-label={`Volumen: ${percent} %`}
        aria-expanded={isOpen}
        aria-controls={sliderId}
        tooltipSide="top"
        onClick={() => setVolumeOpen(!isOpen)}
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
          onChange={(next) => setVolume(next / 100)}
          onCommit={() => unlockVideoVolume(element, volume)}
        />
        <output className={styles.value}>{percent} %</output>
      </div>
    </div>
  );
};

export default VolumeControl;
