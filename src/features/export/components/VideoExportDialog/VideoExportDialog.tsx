import { Download } from "lucide-react";
import { useId, useState, type FormEvent, type ReactNode } from "react";
import { ProgressBar } from "../../../../components/ui/ProgressBar";
import { Button } from "../../../../components/ui/Button";
import {
  Dialog,
  DialogActions,
  DialogClose,
} from "../../../../components/ui/Dialog";
import { useEditorStore } from "../../../../editor/store/editorStore";
import {
  selectAudio,
  selectHasPhoto,
  selectVideo,
  selectVideoClip,
} from "../../../../editor/store/selectors";
import { getDownloadFileName } from "../../../../lib/helper";
import {
  VIDEO_EXTENSION,
  VIDEO_MIME_TYPE,
  defaultExportName,
} from "../../utils/exportName";
import {
  exportAnimation,
  exportVideo,
  type ExportVideoOptions,
} from "../../utils/exportVideo";
import { ANIMATION_VIDEO_SECONDS } from "../../constants/animationVideo";
import type { ExportVideoResult } from "../../utils/videoExportFile";
import { describeVideoFile } from "../../utils/videoDescription";
import {
  videoFrameRates,
  videoOutputFrameRate,
} from "../../utils/videoFrameRates";
import { useVideoExport } from "../../hooks/useVideoExport";
import { useVideoFrameRate } from "../../hooks/useVideoFrameRate";
import type { ExportDialogProps } from "../ExportDialog/ExportDialog";
import styles from "./VideoExportDialog.module.css";
import FileNameField from "../FileNameField/FileNameField";
import VideoChoiceField from "../VideoChoiceField/VideoChoiceField";

/**
 * Exporta el video del documento en MP4. A diferencia de una imagen, tarda:
 * el diálogo se queda abierto con el avance y un botón para cancelar, y
 * mientras tanto no se cierra con Escape ni tocando fuera.
 *
 * Al abrirse lee los fps del video. Si va a más de 30, deja elegir entre 30
 * y los del original, como mucho 60 (`videoFrameRates`); viene marcada la
 * opción alta. Si aún no se saben, o no se pueden leer, no hay nada que
 * elegir y el video sale con los fotogramas del original.
 */
const VideoExportDialog = ({ open, onOpenChange }: ExportDialogProps) => {
  const canvasSize = useEditorStore((state) => state.canvasSize);
  const file = useEditorStore((state) => selectVideo(state)?.file ?? null);
  const isSilent = useEditorStore(
    (state) =>
      selectVideoClip(state)?.volume === 0 && !selectAudio(state)?.volume
  );
  const sourceFrameRate = useVideoFrameRate(file, open);
  const [isWorking, setIsWorking] = useState(false);
  /** Los fps que se eligieron; null = la opción alta, la que viene marcada. */
  const [chosenFrameRate, setChosenFrameRate] = useState<number | null>(null);

  const frameRates =
    sourceFrameRate === null ? [] : videoFrameRates(sourceFrameRate);
  const frameRate = chosenFrameRate ?? frameRates.at(-1) ?? null;
  const outputFrameRate =
    frameRate === null || sourceFrameRate === null
      ? null
      : videoOutputFrameRate(frameRate, sourceFrameRate);

  const close = () => {
    // La próxima vez vuelve a venir marcada la opción alta.
    setChosenFrameRate(null);
    onOpenChange(false);
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next) onOpenChange(true);
        else if (!isWorking) close();
      }}
      title="Exportar video"
      icon={Download}
      description={`${describeVideoFile(canvasSize, frameRate)}, ${isSilent ? "sin sonido" : "con su sonido"}.`}
    >
      {/* Se monta al abrir: cada vez empieza con el nombre sugerido. */}
      <DocumentVideoExportBody
        frameRates={frameRates}
        frameRate={frameRate}
        onFrameRateChange={setChosenFrameRate}
        outputFrameRate={outputFrameRate}
        onDone={close}
        onWorkingChange={setIsWorking}
      />
    </Dialog>
  );
};

interface ExportBodyProps {
  onDone: () => void;
  onWorkingChange: (isWorking: boolean) => void;
}

interface FrameRatePickerProps {
  /**
   * Los fps que se pueden elegir, de menos a más. Con uno solo (o ninguno)
   * no hay nada que elegir y no se muestran.
   */
  frameRates: readonly number[];
  /** Los fps elegidos (null si aún no se saben). */
  frameRate: number | null;
  onFrameRateChange: (frameRate: number) => void;
}

interface DocumentVideoExportBodyProps
  extends ExportBodyProps, FrameRatePickerProps {
  /** Los fps del MP4, o null para dejar los fotogramas del original. */
  outputFrameRate: number | null;
}

/** Exportar el video del documento, con el dibujo encima y su sonido. */
const DocumentVideoExportBody = ({
  outputFrameRate,
  ...props
}: DocumentVideoExportBodyProps) => {
  const fileName = useEditorStore((state) => state.photo.fileName);
  return (
    <VideoExportBody
      {...props}
      runExport={(options) =>
        exportVideo({ ...options, frameRate: outputFrameRate })
      }
      suggestedName={defaultExportName({
        hasPhoto: false,
        isVideo: true,
        fileName,
      })}
    />
  );
};

interface AnimationExportBodyProps extends ExportBodyProps {
  /**
   * Los fps que se pueden elegir: 30 o 60 (`ANIMATION_FRAME_RATES`), o solo
   * 30 si nada se mueve (`STILL_FRAME_RATES`).
   */
  frameRates: readonly number[];
  /** Los fps elegidos. */
  frameRate: number;
  onFrameRateChange: (frameRate: number) => void;
  /** Lo que dura el video. */
  seconds: number;
  /** Elegir lo que dura; sin él, lo deciden el audio o las notificaciones. */
  onSecondsChange?: (seconds: number) => void;
}

const SECONDS_CHOICES = ANIMATION_VIDEO_SECONDS.map((seconds) => ({
  value: seconds,
  label: `${seconds} s`,
  accessibleLabel: `${seconds} segundos`,
}));

/**
 * Exportar un lienzo o una foto con GIFs o con audio como video (lo usa
 * `ExportDialog`, que lo carga bajo demanda desde este archivo).
 */
export const AnimationExportBody = ({
  frameRates,
  frameRate,
  seconds,
  onSecondsChange,
  ...props
}: AnimationExportBodyProps) => {
  const hasPhoto = useEditorStore(selectHasPhoto);
  const fileName = useEditorStore((state) => state.photo.fileName);
  return (
    <VideoExportBody
      {...props}
      frameRates={frameRates}
      frameRate={frameRate}
      runExport={(options) =>
        exportAnimation({ ...options, frameRate, duration: seconds })
      }
      suggestedName={defaultExportName({ hasPhoto, fileName })}
    >
      {onSecondsChange && (
        <VideoChoiceField
          label="Duración"
          choices={SECONDS_CHOICES}
          value={seconds}
          onChange={onSecondsChange}
        />
      )}
    </VideoExportBody>
  );
};

interface VideoExportBodyProps extends ExportBodyProps, FrameRatePickerProps {
  /** Exporta el video y dice cómo terminó. */
  runExport: (options: ExportVideoOptions) => Promise<ExportVideoResult>;
  /** El nombre que se propone (y el que se usa si se deja vacío). */
  suggestedName: string;
  /** Otras opciones del video, encima de los fps. */
  children?: ReactNode;
}

const VideoExportBody = ({
  onDone,
  onWorkingChange,
  frameRates,
  frameRate,
  onFrameRateChange,
  runExport,
  suggestedName,
  children,
}: VideoExportBodyProps) => {
  const [name, setName] = useState(suggestedName);
  const progressId = useId();
  const { percent, ready, exportAs, cancel, deliverReady } = useVideoExport({
    runExport,
    onDone,
    onWorkingChange,
  });

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void exportAs(
      getDownloadFileName(name.trim() || suggestedName, VIDEO_MIME_TYPE)
    );
  };

  if (ready) {
    return (
      <div className={styles.form}>
        <p className={styles.status}>El video está listo.</p>
        <DialogActions>
          <DialogClose asChild>
            <Button size="sm">Cerrar</Button>
          </DialogClose>
          <Button size="sm" variant="primary" onClick={deliverReady}>
            Compartir o guardar
          </Button>
        </DialogActions>
      </div>
    );
  }

  if (percent !== null) {
    return (
      <div className={styles.form}>
        <p id={progressId} className={styles.status}>
          Exportando el video… {percent} %
        </p>
        <ProgressBar value={percent} aria-labelledby={progressId} />
        <DialogActions>
          <Button size="sm" onClick={cancel}>
            Cancelar
          </Button>
        </DialogActions>
      </div>
    );
  }

  return (
    <form className={styles.form} onSubmit={onSubmit}>
      {children}
      {frameRates.length > 1 && frameRate !== null && (
        <VideoChoiceField
          label="Fotogramas por segundo"
          choices={frameRates.map((rate) => ({
            value: rate,
            label: `${rate} fps`,
          }))}
          value={frameRate}
          onChange={onFrameRateChange}
        />
      )}
      <FileNameField
        value={name}
        onChange={setName}
        extension={VIDEO_EXTENSION}
      />
      <DialogActions>
        <DialogClose asChild>
          <Button size="sm">Cancelar</Button>
        </DialogClose>
        <Button type="submit" size="sm" variant="primary">
          Exportar
        </Button>
      </DialogActions>
    </form>
  );
};

export default VideoExportDialog;
