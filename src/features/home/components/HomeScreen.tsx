import {
  ArrowRight,
  Coffee,
  ImagePlus,
  Megaphone,
  TriangleAlert,
  Video,
} from "lucide-react";
import { useId, useState } from "react";
import { Button } from "../../../components/ui/Button";
import { CardSection } from "../../../components/ui/CardSection";
import { ConfirmDialog } from "../../../components/ui/Dialog";
import { toast } from "../../../components/ui/Toast";
import { InfoTooltip } from "../../../components/ui/Tooltip";
import { classNames } from "../../../lib/classNames";
import { KOFI_LABEL, KOFI_URL, SITE_NAME } from "../../../lib/site";
import {
  IMAGE_OPEN_ERROR_MESSAGE,
  VIDEO_EXPORT_UNSUPPORTED_MESSAGE,
} from "../../../lib/messages";
import { useEditorStore } from "../../../editor/store/editorStore";
import {
  selectHasDocumentContent,
  startingModeFor,
} from "../../../editor/store/selectors";
import { useFilePicker } from "../../../hooks/useFilePicker";
import { HOVER_QUERY, useMediaQuery } from "../../../hooks/useMediaQuery";
import { ReleaseNotesNotice, openReleaseNotes } from "../../release-notes";
import { MOD_KEY } from "../../shortcuts";
import styles from "./HomeScreen.module.css";
import { CANVAS_SECTIONS } from "../constants/canvasPresets";
import { NETWORK_ICONS } from "../constants/networkIcons";
import { openImageFile } from "../utils/openImageFile";
import { openVideoFile, VideoOpenError } from "../utils/openVideoFile";
import { useImageDropAndPaste } from "../hooks/useImageDrop";
import { useMaxVideoMinutes } from "../hooks/useMaxVideoMinutes";
import { MAX_VIDEO_MINUTES } from "../constants/videoLimits";

/** La forma del lienzo dibujada en un cuadro de SHAPE_BOX px. */
const SHAPE_BOX = 36;
const shapeStyle = (width: number, height: number) => {
  const scale = SHAPE_BOX / Math.max(width, height);
  return { width: width * scale, height: height * scale };
};

interface HomeScreenProps {
  /** Hay un dibujo guardado que se puede volver a abrir. */
  hasSavedDrawing?: boolean;
  /** La miniatura del dibujo que se puede seguir, como URL. */
  thumbnail?: string | null;
  onOpenSavedDrawing?: () => void;
}

/**
 * Pantalla de inicio: seguir con el documento abierto, abrir una foto (botón,
 * arrastrar o pegar), abrir un video (botón) o empezar un lienzo en blanco de
 * un tamaño: genérico o con las medidas de una red social (una sección por
 * red, ver `CANVAS_SECTIONS`). Arriba, el aviso de novedades (solo después de
 * actualizar la app); al final, un botón que las abre siempre y, si hay
 * `KOFI_URL`, el enlace para dejar una propina.
 *
 * Empezar otro documento borra el actual y su historial, así que si tiene
 * algo se pide confirmación antes. Lo mismo con el dibujo guardado de la
 * visita anterior (`hasSavedDrawing`), que aún no está abierto.
 */
const HomeScreen = ({
  hasSavedDrawing = false,
  thumbnail = null,
  onOpenSavedDrawing,
}: HomeScreenProps) => {
  const isDocumentOpen = useEditorStore(selectHasDocumentContent);
  const hasContent = isDocumentOpen || hasSavedDrawing;
  const setMode = useEditorStore((state) => state.setMode);
  const startingMode = useEditorStore((state) => startingModeFor(state.photo));
  const setStatus = useEditorStore((state) => state.setStatus);
  const loadPhoto = useEditorStore((state) => state.loadPhoto);
  const newDocument = useEditorStore((state) => state.newDocument);
  const canHover = useMediaQuery(HOVER_QUERY);
  const maxVideoMinutes = useMaxVideoMinutes();
  const videoHintId = useId();
  const videoLimitsId = useId();
  // Lo que se hará al confirmar "Descartar y abrir".
  const [pending, setPending] = useState<(() => void) | null>(null);

  const continueEditing = () => {
    if (isDocumentOpen) setMode(startingMode);
    else onOpenSavedDrawing?.();
  };

  const runOrConfirm = (action: () => void) => {
    if (hasContent) setPending(() => action);
    else action();
  };

  const openFile = async (file: File) => {
    setStatus("loading");
    try {
      loadPhoto(await openImageFile(file));
      setMode("draw");
    } catch (error) {
      console.error(error);
      toast.error(IMAGE_OPEN_ERROR_MESSAGE);
    } finally {
      setStatus("idle");
    }
  };

  const openVideo = async (file: File) => {
    setStatus("loadingVideo");
    try {
      loadPhoto(await openVideoFile(file));
      setMode("player");
    } catch (error) {
      console.error(error);
      toast.error(
        error instanceof VideoOpenError
          ? error.message
          : "No se pudo abrir el video"
      );
    } finally {
      setStatus("idle");
    }
  };

  const isDragging = useImageDropAndPaste((file) =>
    runOrConfirm(() => void openFile(file))
  );

  const photoPicker = useFilePicker({ accept: "image/*", onFile: openFile });
  const videoPicker = useFilePicker({ accept: "video/*", onFile: openVideo });

  return (
    <div className={styles.home}>
      <section className={styles.card} aria-labelledby="home-title">
        <header className={styles.intro}>
          <h1 id="home-title" className={styles.title}>
            {SITE_NAME}
          </h1>
          <div className={styles.subtitleRow}>
            <p className={styles.subtitle}>
              Dibuja, escribe y añade fondos a tus fotos.
            </p>
            {/* Exportar como video depende del codificador del navegador
                (WebCodecs): en algunos móviles no hay ninguno que admita
                el tamaño del documento. Ver `encodeFrames`. */}
            <InfoTooltip
              label="Aviso sobre exportar video"
              icon={TriangleAlert}
            >
              <TriangleAlert aria-hidden="true" />
              <div className={styles.exportWarning}>
                <p>
                  En algunos teléfonos no se puede exportar como video y sale «
                  {VIDEO_EXPORT_UNSUPPORTED_MESSAGE}». Puede pasar porque:
                </p>
                <ul>
                  <li>
                    <strong>
                      el teléfono no puede crear un video tan grande:
                    </strong>{" "}
                    algunos solo llegan a Full HD, y una foto vertical a veces
                    lo supera;
                  </li>
                  <li>
                    <strong>el navegador no puede crear videos:</strong> pasa
                    con navegadores antiguos o con el que se abre dentro de
                    otras apps.
                  </li>
                </ul>
                <p>
                  Prueba con Chrome o Safari actualizados, o desde un ordenador.
                  Como imagen sí se puede exportar.
                </p>
              </div>
            </InfoTooltip>
          </div>
        </header>

        <ReleaseNotesNotice />

        {hasContent && (
          <Button
            variant="primary"
            className={classNames(
              styles.action,
              styles.primaryAction,
              styles.continueAction
            )}
            onClick={continueEditing}
          >
            <span className={styles.thumbnail}>
              {thumbnail && <img src={thumbnail} alt="" />}
            </span>
            <span className={styles.continueLabel}>Seguir editando</span>
            <ArrowRight aria-hidden="true" />
          </Button>
        )}

        <div className={styles.open}>
          {photoPicker.fileInput}
          {/* Solo un botón azul: con un dibujo pendiente, «Seguir editando». */}
          <Button
            variant={hasContent ? undefined : "primary"}
            className={classNames(
              styles.action,
              !hasContent && styles.primaryAction
            )}
            onClick={() => runOrConfirm(photoPicker.openPicker)}
          >
            <ImagePlus aria-hidden="true" />
            Abrir una foto
          </Button>
          {canHover && (
            <p className={styles.hint}>
              o arrástrala aquí · {MOD_KEY}+V para pegarla
            </p>
          )}
        </div>

        <div className={styles.open}>
          {videoPicker.fileInput}
          <Button
            className={styles.action}
            onClick={() => runOrConfirm(videoPicker.openPicker)}
            aria-describedby={
              maxVideoMinutes === null
                ? undefined
                : `${videoHintId} ${videoLimitsId}`
            }
          >
            <Video aria-hidden="true" />
            Agregar video
          </Button>
          {/* El límite de este equipo y, debajo, el de cada tipo de equipo
              (ver `MAX_VIDEO_MINUTES`). */}
          {maxVideoMinutes !== null && (
            <>
              <p id={videoHintId} className={styles.hint}>
                En este equipo, videos de hasta {maxVideoMinutes} minutos.
              </p>
              <p id={videoLimitsId} className={styles.hint}>
                En ordenador se permiten hasta {MAX_VIDEO_MINUTES.onDiskDesktop}{" "}
                minutos y en móvil hasta {MAX_VIDEO_MINUTES.onDiskTouch}.
                Algunos navegadores solo permiten {MAX_VIDEO_MINUTES.inMemory}.
              </p>
            </>
          )}
        </div>

        {CANVAS_SECTIONS.map((section) => (
          <CardSection
            key={section.id}
            title={section.title}
            icon={NETWORK_ICONS[section.id]}
            headingLevel={2}
            gridClassName={styles.presets}
          >
            {section.presets.map(({ id, label, size }) => {
              const { width, height } = size();
              const name = section.network
                ? `${label} de ${section.network}`
                : label;
              return (
                <button
                  key={id}
                  type="button"
                  className={styles.preset}
                  aria-label={`${name}, ${width} × ${height} píxeles`}
                  onClick={() => runOrConfirm(() => newDocument(size()))}
                >
                  <span className={styles.shapeBox} aria-hidden="true">
                    <span
                      className={styles.shape}
                      style={shapeStyle(width, height)}
                    />
                  </span>
                  <span className={styles.presetLabel}>{label}</span>
                  <span className={styles.presetSize} aria-hidden="true">
                    {width} × {height}
                  </span>
                </button>
              );
            })}
          </CardSection>
        ))}

        <footer className={styles.footer}>
          <Button size="sm" onClick={() => void openReleaseNotes()}>
            <Megaphone aria-hidden="true" />
            Novedades
          </Button>
          {KOFI_URL && (
            <Button size="sm" asChild>
              <a href={KOFI_URL} target="_blank" rel="noopener noreferrer">
                <Coffee aria-hidden="true" />
                {KOFI_LABEL}
              </a>
            </Button>
          )}
        </footer>
      </section>

      {isDragging && (
        <div className={styles.dropOverlay} aria-hidden="true">
          Suelta la imagen para abrirla
        </div>
      )}

      <ConfirmDialog
        open={pending !== null}
        onOpenChange={(open) => !open && setPending(null)}
        title="Tienes un dibujo pendiente"
        description="¿Quieres seguir con él? Si abres otra cosa, se borrará y no podrás recuperarlo."
        cancelLabel="Seguir editando"
        onCancel={continueEditing}
        confirmLabel="Descartar y abrir"
        isDestructive
        onConfirm={() => {
          const action = pending;
          setPending(null);
          action?.();
        }}
      />
    </div>
  );
};

export default HomeScreen;
