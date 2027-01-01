import { Film, Music } from "lucide-react";
import type { IconComponent } from "../../../../components/ui/Button";
import { SliderBar } from "../../../../components/ui/SliderBar";
import styles from "./VolumeMixer.module.css";

interface Sound {
  /** De 0 a 1. */
  volume: number;
  onChange: (volume: number) => void;
}

interface VolumeMixerProps {
  id: string;
  isOpen: boolean;
  video: Sound;
  audio: Sound;
}

interface VolumeRowProps extends Sound {
  icon: IconComponent;
  name: string;
  label: string;
}

const VolumeRow = ({
  icon: Icon,
  name,
  label,
  volume,
  onChange,
}: VolumeRowProps) => {
  const percent = Math.round(volume * 100);
  return (
    <div className={styles.row}>
      <Icon aria-hidden="true" />
      <span className={styles.name} aria-hidden="true">
        {name}
      </span>
      <SliderBar
        className={styles.bar}
        label={label}
        value={percent}
        min={0}
        max={100}
        valueText={`${percent} %`}
        onChange={(next) => onChange(next / 100)}
      />
      <output className={styles.value}>{percent} %</output>
    </div>
  );
};

/**
 * Los dos volúmenes de un video con audio: el de su sonido y el del audio. Sale
 * encima del botón del volumen.
 */
const VolumeMixer = ({ id, isOpen, video, audio }: VolumeMixerProps) => (
  <div
    id={id}
    className={styles.mixer}
    role="group"
    aria-label="Volumen"
    data-open={isOpen || undefined}
  >
    <VolumeRow icon={Film} name="Video" label="Volumen del video" {...video} />
    <VolumeRow icon={Music} name="Audio" label="Volumen del audio" {...audio} />
  </div>
);

export default VolumeMixer;
