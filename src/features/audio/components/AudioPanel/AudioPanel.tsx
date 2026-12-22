import {
  EllipsisVertical,
  Music,
  Pause,
  Play,
  RefreshCw,
  Trash2,
  Volume1,
  Volume2,
  VolumeX,
} from "lucide-react";
import { useEffect, useEffectEvent, useState } from "react";
import { IconButton } from "../../../../components/ui/Button";
import { Menu } from "../../../../components/ui/Menu";
import { Panel } from "../../../../components/ui/Panel";
import { Slider } from "../../../../components/ui/Slider";
import { isWholeAudio } from "../../../../editor/model/audioClip";
import type { AudioClip } from "../../../../editor/model/types";
import {
  editorStore,
  useEditorStore,
} from "../../../../editor/store/editorStore";
import { selectAudio } from "../../../../editor/store/selectors";
import { formatTime } from "../../../../lib/formatTime";
import {
  audioPanelStore,
  useAudioPanelStore,
} from "../../stores/audioPanelStore";
import {
  pausePreview,
  playClip,
  setPreviewVolume,
  stopPreview,
  unlockPreview,
  usePreviewStatus,
} from "../../utils/audioPreview";
import { coverUrlFor } from "../../utils/coverUrl";
import { loadWaveform, useWaveform } from "../../utils/waveform";
import AudioOverview from "../AudioOverview/AudioOverview";
import AudioTrimmer from "../AudioTrimmer/AudioTrimmer";
import styles from "./AudioPanel.module.css";

/**
 * Tras un cambio del trozo (una tecla, deshacer), cuánto se espera sin más
 * cambios antes de prepararlo y hacerlo sonar.
 */
const PLAY_DELAY_MS = 150;

const VOLUME_MERGE_KEY = "audio-volume";

const volumeIconFor = (volume: number) =>
  volume === 0 ? VolumeX : volume < 0.5 ? Volume1 : Volume2;

/** Lo de dentro del panel: solo está montado con el panel abierto. */
const AudioPanelBody = ({ audio }: { audio: AudioClip }) => {
  const waveform = useWaveform();
  const status = usePreviewStatus();
  const [isAdjusting, setIsAdjusting] = useState(false);
  const [isVolumeOpen, setIsVolumeOpen] = useState(false);
  const isCurrentWaveform = waveform.file === audio.file;
  const peaks = isCurrentWaveform ? waveform.peaks : null;
  const isWaveformReady = isCurrentWaveform && waveform.isComplete;
  const isPlaying = status === "playing";
  const isLoading = !isWaveformReady || status === "preparing";
  const percent = Math.round(audio.volume * 100);
  const VolumeIcon = volumeIconFor(audio.volume);
  const coverUrl = audio.cover && coverUrlFor(audio.cover);

  // La onda de un audio que vuelve al deshacer (o que se dejó de leer).
  useEffect(() => {
    void loadWaveform(audio.file, audio.duration);
  }, [audio.file, audio.duration]);

  // Suena con el panel abierto, cuando la onda está lista y cada vez que
  // cambia el trozo (al soltarlo). Al cerrar el panel, se para.
  const playCurrentClip = useEffectEvent(() => void playClip(audio));
  useEffect(() => {
    if (!isWaveformReady) {
      pausePreview();
      return;
    }
    if (isAdjusting) return;
    const timer = setTimeout(playCurrentClip, PLAY_DELAY_MS);
    return () => clearTimeout(timer);
  }, [audio.file, audio.start, audio.length, isWaveformReady, isAdjusting]);
  useEffect(() => stopPreview, []);

  useEffect(() => setPreviewVolume(audio.volume), [audio.volume]);

  useEffect(() => {
    const stopWhenHidden = () => {
      if (document.hidden) stopPreview();
    };
    document.addEventListener("visibilitychange", stopWhenHidden);
    return () =>
      document.removeEventListener("visibilitychange", stopWhenHidden);
  }, []);

  const togglePlay = () => {
    if (isPlaying) {
      stopPreview();
      return;
    }
    unlockPreview();
    void playClip(audio);
  };

  const setVolume = (value: number) =>
    editorStore
      .getState()
      .setAudio({ ...audio, volume: value / 100 }, VOLUME_MERGE_KEY);

  const duration = formatTime(audio.duration);

  return (
    <div className={styles.body}>
      <div className={styles.song}>
        <button
          type="button"
          className={styles.cover}
          aria-label={isPlaying ? "Pausar" : "Reproducir"}
          aria-busy={isLoading || undefined}
          data-has-cover={coverUrl ? true : undefined}
          onClick={togglePlay}
        >
          {coverUrl && (
            <img className={styles.coverImage} src={coverUrl} alt="" />
          )}
          {isLoading ? (
            <span className={styles.spinner} aria-hidden="true" />
          ) : isPlaying ? (
            <Pause aria-hidden="true" />
          ) : (
            <Play aria-hidden="true" />
          )}
        </button>
        <div className={styles.titles}>
          <span className={styles.title}>{audio.title}</span>
          <span className={styles.subtitle}>
            {audio.artist ? `${audio.artist} · ${duration}` : duration}
          </span>
        </div>
        <IconButton
          icon={VolumeIcon}
          className={styles.volumeButton}
          aria-label={`Volumen: ${percent} %`}
          aria-expanded={isVolumeOpen}
          onClick={() => setIsVolumeOpen(!isVolumeOpen)}
        />
      </div>
      {isVolumeOpen && (
        <Slider
          label="Volumen"
          value={percent}
          min={0}
          max={100}
          valueText={`${percent} %`}
          onChange={setVolume}
        />
      )}
      {!isWholeAudio(audio.duration) && (
        <AudioOverview audio={audio} peaks={peaks} />
      )}
      <AudioTrimmer
        audio={audio}
        peaks={peaks}
        onAdjustingChange={setIsAdjusting}
      />
    </div>
  );
};

export interface AudioPanelProps {
  /** Abre el selector para elegir otro audio («Cambiar audio»). */
  onChangeAudio: () => void;
}

/**
 * El panel Audio: la canción (que suena mientras está abierto), su volumen y
 * el recortador para elegir el trozo. Lo abren «Añadir audio» y la píldora
 * del audio; ⋮ deja cambiarlo o quitarlo.
 */
const AudioPanel = ({ onChangeAudio }: AudioPanelProps) => {
  const audio = useEditorStore(selectAudio);
  const isOpen = useAudioPanelStore((state) => state.isOpen);
  const setIsOpen = useAudioPanelStore((state) => state.setIsOpen);

  // Sin audio (quitado, deshecho o un documento nuevo), el panel se cierra.
  useEffect(() => {
    if (!audio) audioPanelStore.getState().setIsOpen(false);
  }, [audio]);

  const menu = (
    <Menu
      trigger={
        <IconButton
          icon={EllipsisVertical}
          aria-label="Más opciones del audio"
        />
      }
      items={[
        { label: "Cambiar audio", icon: RefreshCw, onSelect: onChangeAudio },
        {
          label: "Quitar audio",
          icon: Trash2,
          onSelect: () => editorStore.getState().setAudio(null),
        },
      ]}
    />
  );

  return (
    <Panel
      open={isOpen && audio !== null}
      onOpenChange={setIsOpen}
      title="Audio"
      icon={Music}
      description={
        audio && isWholeAudio(audio.duration)
          ? "Los audios de menos de 15 s se usan enteros."
          : "Arrastra la onda para elegir el trozo."
      }
      headerAction={menu}
    >
      {audio && <AudioPanelBody audio={audio} />}
    </Panel>
  );
};

export default AudioPanel;
