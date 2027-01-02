import { useEffect, useRef } from "react";
import { whileAnyOverlayOpen } from "../components/ui/openOverlays";
import { measureTextBox } from "../editor/elements/textMeasure";
import { NO_INSETS } from "../editor/engine/viewport";
import {
  pauseAnimations,
  pauseAnimationsForOverlays,
} from "../editor/stage/animationClock";
import EditorStage from "../editor/stage/EditorStage";
import { setTextBoxMeasurer } from "../editor/stage/editTextStyle";
import { viewStore } from "../editor/stage/viewStore";
import { editorStore, useEditorStore } from "../editor/store/editorStore";
import { endMergeOnRelease } from "../editor/store/endMergeOnRelease";
import { selectVideo } from "../editor/store/selectors";
import {
  AudioChip,
  AudioPanel,
  MusicCardPanel,
  MusicCardStyleButton,
  useAddAudio,
} from "../features/audio";
import { drawingSaver } from "../features/autosave";
import { BackdropButton } from "../features/backdrop";
import { ModeSwitcher, SizeSlider } from "../features/drawing";
import { EditorHeader } from "../features/editor-header";
import { ShortcutsDialog } from "../features/shortcuts";
import {
  InsertMenu,
  useInsertFileDrop,
  watchUnusedFiles,
} from "../features/images";
import {
  NotificationEditButton,
  NotificationPanel,
  NotificationStepButton,
  useAddNotification,
} from "../features/notification";
import {
  PhotoFrameEditButton,
  PhotoFramePanel,
  useAddPhotoFrames,
} from "../features/photo-frame";
import { PreviewPlayButton } from "../features/preview";
import { ElementActions } from "../features/text";
import {
  openDate,
  openTime,
  TimeDateEditButton,
  TimeDatePanel,
} from "../features/time-date";
import {
  handlePlayerTap,
  PlayerControls,
  PlayerTimeline,
  PlayOverlay,
  watchSelectedStrip,
} from "../features/video";
import { GridOverlay, ViewMenu } from "../features/view";
import {
  openWeather,
  WeatherEditButton,
  WeatherPanel,
} from "../features/weather";
import { DESKTOP_QUERY, useMediaQuery } from "../hooks/useMediaQuery";
import { whilePageAway } from "../lib/whilePageAway";
import styles from "./EditorShell.module.css";
import FooterToolbar from "./FooterToolbar";
import { useUiStore } from "./uiStore";

// Cambiar la fuente, el grosor o el tamaño de un texto mide su caja con Konva,
// que solo está en el editor: se lo damos a `editTextStyle`, que usan también
// los atajos de teclado (del inicio).
setTextBoxMeasurer(measureTextBox);

/**
 * El editor: el lienzo a pantalla completa, con la cabecera y la barra
 * inferior flotando encima (position: absolute) para que no le quiten altura.
 * Las dos son transparentes: solo sus grupos de botones tienen fondo. Es todo
 * lo que necesita Konva, así que va en su propio archivo y se carga bajo
 * demanda (ver App): la pantalla de inicio no lo descarga.
 *
 * Al ajustar a pantalla, el documento deja libre la altura de la cabecera
 * (sus botones quedan siempre a mano, sin tapar el dibujo). Bajo la barra
 * inferior sí puede quedar, salvo en Reproductor: ahí el video se ve entero
 * encima de sus barras. Con las barras ocultas (menú de la vista), el documento
 * usa toda la pantalla.
 *
 * El lienzo es el Stage de Konva con el fondo, la pintura, los textos y las
 * imágenes. Encima, el slider de tamaño (borde izquierdo) y el menú de la
 * vista (derecha), colocados por encima de la barra inferior con su altura
 * (`--footer-height`, 0 con las barras ocultas), y debajo del elemento
 * seleccionado, sus acciones (duplicar y eliminar). Desde ese menú se activa
 * la cuadrícula (`GridOverlay`), que va sobre el lienzo. El selector de modo va en la
 * cabecera, con el botón "Fondo" al lado de "Texto": con texto en escritorio y
 * solo con iconos en el móvil. A su derecha, en los dos modos, el menú
 * "Insertar" (+). En la foto y el lienzo, el audio tiene su panel y, bajo la
 * cabecera, su píldora.
 * Con un video abierto, el selector tiene también la sección Reproductor: abajo
 * va la tira para recortarlo, con la de su audio, en vez de las herramientas
 * (`FooterToolbar`), encima su volumen y su propio deshacer y rehacer (los de la cabecera, que son
 * los del dibujo, no salen), y tocar el lienzo reproduce o pausa. En modo
 * Texto, las herramientas solo salen con un texto seleccionado, como el slider
 * de tamaño.
 *
 * Con el editor cerrado (en el inicio) el lienzo se oculta pero sigue
 * montado: el documento y sus rasters no se pierden.
 */
const EditorShell = ({ isOpen }: { isOpen: boolean }) => {
  const video = useEditorStore(selectVideo);
  const playerVideo = useEditorStore((state) =>
    state.mode === "player" ? selectVideo(state) : null
  );
  const isInPlayer = playerVideo !== null;
  const isDesktop = useMediaQuery(DESKTOP_QUERY);
  const areBarsHidden = useUiStore((state) => state.areBarsHidden);
  const stageRef = useRef<HTMLElement>(null);
  const footerRef = useRef<HTMLElement>(null);
  const addAudio = useAddAudio();
  const addPhotoFrames = useAddPhotoFrames();
  const { canAddNotification, addNotification } = useAddNotification();
  useInsertFileDrop(stageRef, isOpen);

  // Pintar stickers y GIFs ralentiza la edición: con un diálogo, un panel,
  // un menú o un globo abierto, se pausan (y el video con ellos).
  useEffect(() => whileAnyOverlayOpen(pauseAnimationsForOverlays), []);
  // En otra pestaña o ventana, todo lo que se mueve en el lienzo se para. El
  // audio se pausa aparte (`audioPreview`), y exportar sigue.
  useEffect(() => whilePageAway(pauseAnimations), []);

  // Los archivos insertados que ya no usa el documento ni su historial se
  // sueltan: su URL y la imagen o la animación que se abrió de ellos.
  useEffect(() => watchUnusedFiles(editorStore), []);

  useEffect(() => watchSelectedStrip(), []);

  // El dibujo se guarda solo en el navegador: recargar no lo pierde.
  useEffect(() => drawingSaver.watch(), []);

  // Un arrastre (o un rato con el foco en un control) es un solo paso del
  // historial; el siguiente, otro.
  useEffect(() => endMergeOnRelease(editorStore), []);

  useEffect(
    function keepDocumentClearOfBars() {
      const stage = stageRef.current;
      if (!stage) return;
      const readHeight = (name: string) =>
        parseFloat(getComputedStyle(stage).getPropertyValue(name)) || 0;
      const top = areBarsHidden ? 0 : readHeight("--header-height");
      // Para colocar el slider de tamaño (0 con las barras ocultas).
      stage.style.setProperty("--header-offset", `${top}px`);

      const footer = footerRef.current;
      const update = () => {
        const footerHeight = areBarsHidden ? 0 : (footer?.offsetHeight ?? 0);
        stage.style.setProperty("--footer-height", `${footerHeight}px`);
        // Con poca altura (un móvil girado) es menor.
        const controlsHeight = readHeight("--player-controls-height");
        viewStore.getState().setInsets({
          ...NO_INSETS,
          top,
          bottom:
            isInPlayer && !areBarsHidden ? footerHeight + controlsHeight : 0,
        });
      };
      update();
      if (!footer) return;
      // La altura del pie cambia con el modo, y la del lienzo, al girar el móvil.
      const observer = new ResizeObserver(update);
      observer.observe(footer);
      observer.observe(stage);
      return () => observer.disconnect();
    },
    [isOpen, areBarsHidden, isInPlayer]
  );

  return (
    <>
      {isOpen && (
        <EditorHeader
          center={
            <div className={styles.headerCenter}>
              <ModeSwitcher
                isIconOnly={!isDesktop}
                trailing={<BackdropButton isIconOnly={!isDesktop} />}
              />
              <InsertMenu
                options={{
                  weather: { onSelect: openWeather },
                  audio: { onSelect: addAudio.pickAudio },
                  photoFrame: { onSelect: addPhotoFrames.pickPhotos },
                  notification: {
                    onSelect: addNotification,
                    disabled: !canAddNotification,
                  },
                  time: { onSelect: openTime },
                  date: { onSelect: openDate },
                }}
              />
            </div>
          }
          // En un video, el audio suena con él.
          below={!video && <AudioChip />}
        />
      )}

      <main ref={stageRef} className={styles.stage}>
        <div className={styles.canvas} hidden={!isOpen}>
          <EditorStage
            onPlayerTap={handlePlayerTap}
            // Va con el elemento, no con las barras: si se ocultan, sigue.
            selectionBar={
              isOpen && (
                <ElementActions
                  leading={
                    <>
                      <MusicCardStyleButton />
                      <NotificationStepButton direction="previous" />
                      <PreviewPlayButton />
                      <NotificationStepButton direction="next" />
                      <NotificationEditButton />
                      <WeatherEditButton />
                      <TimeDateEditButton />
                      <PhotoFrameEditButton />
                    </>
                  }
                />
              )
            }
          />
        </div>
        {/* Con las barras ocultas, el video se ve sin nada encima; tocarlo
            sigue reproduciendo y pausando. */}
        {playerVideo && !areBarsHidden && (
          <>
            <PlayOverlay video={playerVideo} />
            <PlayerControls />
          </>
        )}
        {isOpen && (
          <>
            <SizeSlider />
            <ViewMenu />
            <GridOverlay />
          </>
        )}
      </main>

      {isOpen && (
        <footer
          ref={footerRef}
          className={styles.footer}
          data-hidden={areBarsHidden || undefined}
          // Oculta: fuera del orden de Tab y de los lectores de pantalla.
          inert={areBarsHidden}
        >
          {playerVideo && <PlayerTimeline video={playerVideo} />}
          <FooterToolbar />
        </footer>
      )}

      {isOpen && (
        <>
          <ShortcutsDialog />
          {video ? (
            <MusicCardPanel />
          ) : (
            <AudioPanel onChangeAudio={addAudio.pickAudio} />
          )}
          <NotificationPanel />
          <WeatherPanel />
          <TimeDatePanel />
          <PhotoFramePanel />
        </>
      )}
      {addAudio.fileInput}
      {addPhotoFrames.fileInput}
    </>
  );
};

export default EditorShell;
