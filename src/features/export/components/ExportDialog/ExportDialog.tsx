import { Download } from "lucide-react";
import { Suspense, lazy, useState, type FormEvent } from "react";
import { Button } from "../../../../components/ui/Button";
import {
  Dialog,
  DialogActions,
  DialogClose,
} from "../../../../components/ui/Dialog";
import {
  Segmented,
  type SegmentedItem,
} from "../../../../components/ui/Segmented";
import { toast } from "../../../../components/ui/Toast";
import { lastEntranceEnd } from "../../../../editor/elements/textAnimation/entranceEnd";
import { useEditorStore } from "../../../../editor/store/editorStore";
import {
  selectAudio,
  selectElements,
  selectExportsAsVideo,
  selectHasAnimation,
  selectHasPhoto,
  selectHasVideo,
  selectNotifications,
} from "../../../../editor/store/selectors";
import { fitVideoSize } from "../../../../lib/videoSize";
import { ANIMATION_VIDEO_SECONDS } from "../../constants/animationVideo";
import {
  ANIMATION_FRAME_RATES,
  HIGH_FRAME_RATE,
  STILL_FRAME_RATES,
} from "../../constants/frameRates";
import { contentVideoSeconds } from "../../utils/contentVideoSeconds";
import { describeVideoFile } from "../../utils/videoDescription";
import { exportImage } from "../../utils/exportImage";
import styles from "./ExportDialog.module.css";
import { defaultExportName, exportExtension } from "../../utils/exportName";
import FileNameField from "../FileNameField/FileNameField";

/**
 * El diálogo de exportar un video va en su propio archivo de JavaScript: solo
 * se descarga con un video abierto (el editor no lo carga para una foto).
 */
const VideoExportDialog = lazy(
  () => import("../VideoExportDialog/VideoExportDialog")
);
/** El video de un lienzo con GIFs se exporta igual: va en el mismo archivo. */
const AnimationExportBody = lazy(() =>
  import("../VideoExportDialog/VideoExportDialog").then((module) => ({
    default: module.AnimationExportBody,
  }))
);

export interface ExportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * Exportar el documento: una imagen; si el fondo es un video, ese video con
 * el dibujo encima (`VideoExportDialog`); y si es un lienzo o una foto con
 * algo que se mueve (GIFs, stickers, manchas animadas) o con audio, a elegir
 * entre imagen y video (`AnimatedExportDialog`).
 */
const ExportDialog = (props: ExportDialogProps) => {
  const isVideo = useEditorStore(selectHasVideo);
  const exportsAsVideo = useEditorStore(selectExportsAsVideo);
  if (isVideo) {
    return (
      // Se pide al abrir el video, no al pulsar Exportar: para entonces ya está.
      <Suspense fallback={null}>
        <VideoExportDialog {...props} />
      </Suspense>
    );
  }
  return exportsAsVideo ? (
    <AnimatedExportDialog {...props} />
  ) : (
    <ImageExportDialog {...props} />
  );
};

/** Cómo se guarda la imagen: a la resolución de la foto o del lienzo. */
const useImageDescription = () => {
  const hasPhoto = useEditorStore(selectHasPhoto);
  const { width, height } = useEditorStore((state) => state.canvasSize);
  return hasPhoto
    ? "Se guarda a la resolución de la foto original."
    : `Se guarda a ${width} × ${height} px.`;
};

/**
 * Pide el nombre del archivo (ya relleno) y exporta. La imagen sale con el
 * formato de la foto original (o PNG si no hay foto); en el móvil se abre la
 * hoja de compartir.
 */
const ImageExportDialog = ({ open, onOpenChange }: ExportDialogProps) => (
  <Dialog
    open={open}
    onOpenChange={onOpenChange}
    title="Exportar imagen"
    icon={Download}
    description={useImageDescription()}
  >
    {/* Se monta al abrir: cada vez empieza con el nombre sugerido. */}
    <ExportForm onDone={() => onOpenChange(false)} />
  </Dialog>
);

type ExportKind = "image" | "video";

const EXPORT_KINDS: readonly SegmentedItem<ExportKind>[] = [
  { value: "image", label: "Imagen" },
  { value: "video", label: "Video" },
];

/** Al abrir el diálogo: si algo se mueve, lo normal es querer verlo moverse. */
const DEFAULT_KIND: ExportKind = "video";
/** Y con los fps más fluidos. */
const DEFAULT_FRAME_RATE = HIGH_FRAME_RATE;
/** Y con lo más corto, que se exporta antes. */
const DEFAULT_SECONDS: number = ANIMATION_VIDEO_SECONDS[0];

/** "15 segundos", "1 segundo". */
const describeSeconds = (seconds: number) => {
  const whole = Math.max(1, Math.round(seconds));
  return whole === 1 ? "1 segundo" : `${whole} segundos`;
};

/**
 * Exportar un lienzo o una foto con GIFs, stickers, manchas animadas, textos
 * con animación, notificaciones o audio: como imagen (el fotograma que se ve,
 * sin sonido) o como video con todo moviéndose y el sonido del audio. Sin audio
 * ni notificaciones, se elige cuánto dura (ver `contentVideoSeconds`). Mientras
 * se exporta el video no se puede cerrar el diálogo, y desde que empieza ya no
 * se puede cambiar de opción.
 */
const AnimatedExportDialog = ({ open, onOpenChange }: ExportDialogProps) => {
  const [kind, setKind] = useState<ExportKind>(DEFAULT_KIND);
  const [frameRate, setFrameRate] = useState(DEFAULT_FRAME_RATE);
  const [chosenSeconds, setChosenSeconds] = useState(DEFAULT_SECONDS);
  const [isWorking, setIsWorking] = useState(false);
  /**
   * Si ya se empezó a exportar el video. Desde entonces el diálogo se cierra
   * solo o, en el móvil, espera con «El video está listo»: ahí cambiar a
   * imagen perdería el video ya exportado, así que ya no se ofrece.
   */
  const [hasStartedVideo, setHasStartedVideo] = useState(false);
  const imageDescription = useImageDescription();
  const canvasSize = useEditorStore((state) => state.canvasSize);
  const hasAnimation = useEditorStore(selectHasAnimation);
  const audio = useEditorStore(selectAudio);
  const notifications = useEditorStore(selectNotifications);
  // Medir los textos cuesta, y cerrado también corre en cada cambio.
  const entranceEnd = useEditorStore((state) =>
    open ? lastEntranceEnd(selectElements(state), state.canvasSize) : 0
  );
  const videoSize = fitVideoSize(canvasSize);
  const frameRates = hasAnimation ? ANIMATION_FRAME_RATES : STILL_FRAME_RATES;
  const videoFrameRate = hasAnimation ? frameRate : STILL_FRAME_RATES[0];
  const contentSeconds = contentVideoSeconds({
    audio,
    notifications,
    entranceEnd,
  });
  const videoSeconds = contentSeconds ?? chosenSeconds;
  const videoDescription = [
    describeVideoFile(videoSize, videoFrameRate),
    describeSeconds(videoSeconds),
    audio ? "con sonido." : "sin sonido.",
  ].join(", ");

  const changeWorking = (working: boolean) => {
    setIsWorking(working);
    if (working) setHasStartedVideo(true);
  };

  const changeOpen = (next: boolean) => {
    if (next) return onOpenChange(true);
    if (isWorking) return;
    // La próxima vez vuelve a empezar en las opciones de siempre.
    setKind(DEFAULT_KIND);
    setFrameRate(DEFAULT_FRAME_RATE);
    setChosenSeconds(DEFAULT_SECONDS);
    setHasStartedVideo(false);
    onOpenChange(false);
  };
  const close = () => changeOpen(false);

  const isVideo = kind === "video";
  return (
    <Dialog
      open={open}
      onOpenChange={changeOpen}
      // Solo «Exportar»: la opción marcada debajo ya dice imagen o video.
      title="Exportar"
      icon={Download}
      description={isVideo ? videoDescription : imageDescription}
    >
      {!hasStartedVideo && (
        <Segmented
          label="Exportar como"
          value={kind}
          onChange={setKind}
          items={EXPORT_KINDS}
        />
      )}
      {isVideo ? (
        <Suspense fallback={null}>
          <AnimationExportBody
            frameRates={frameRates}
            frameRate={videoFrameRate}
            onFrameRateChange={setFrameRate}
            seconds={videoSeconds}
            onSecondsChange={
              contentSeconds === null ? setChosenSeconds : undefined
            }
            onDone={close}
            onWorkingChange={changeWorking}
          />
        </Suspense>
      ) : (
        <ExportForm onDone={close} />
      )}
    </Dialog>
  );
};

const ExportForm = ({ onDone }: { onDone: () => void }) => {
  const hasPhoto = useEditorStore(selectHasPhoto);
  const mimeType = useEditorStore((state) => state.photo.mimeType);
  const fileName = useEditorStore((state) => state.photo.fileName);
  const suggested = () => defaultExportName({ hasPhoto, fileName });
  const setStatus = useEditorStore((state) => state.setStatus);
  const [name, setName] = useState(suggested);
  const extension = exportExtension(hasPhoto ? mimeType : null);

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const exportName = name.trim() || suggested();
    onDone();
    setStatus("exporting");
    try {
      const saved = await exportImage({ fileName: exportName });
      // Con la hoja de compartir del móvil, el sistema ya da su respuesta.
      if (saved.result === "downloaded") {
        toast.success(`Imagen descargada: ${saved.fileName}`);
      }
    } catch (error) {
      console.error(error);
      toast.error("No se pudo exportar la imagen");
    } finally {
      setStatus("idle");
    }
  };

  return (
    <form className={styles.form} onSubmit={onSubmit}>
      <FileNameField value={name} onChange={setName} extension={extension} />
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

export default ExportDialog;
