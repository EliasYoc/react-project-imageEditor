import { useEffect, useState } from "react";
import { Spinner } from "../components/ui/Spinner";
import { Toaster, toast } from "../components/ui/Toast";
import { TooltipProvider } from "../components/ui/Tooltip";
import type { Status } from "../editor/model/types";
import { editorStore, useEditorStore } from "../editor/store/editorStore";
import { selectIsEditorOpen } from "../editor/store/selectors";
import {
  lookForPendingDrawing,
  openPendingDrawing,
  useDrawingThumbnail,
  useHasPendingDrawing,
} from "../features/autosave";
import { HomeScreen, usePreventFileDropNavigation } from "../features/home";
import { ReleaseNotes } from "../features/release-notes";
import { useKeyboardShortcuts } from "../features/shortcuts";
import { removeLeftoverScratchFiles } from "../lib/scratchDirectory";
import styles from "./App.module.css";

/**
 * Lo que tapa la pantalla con el indicador de carga. Exportar un video no:
 * su avance se ve en el diálogo de exportar.
 */
const STATUS_LABELS: Partial<Record<Status, string>> = {
  loading: "Abriendo la imagen",
  loadingVideo: "Abriendo el video",
  loadingDrawing: "Abriendo el dibujo",
  exporting: "Exportando la imagen",
};

/**
 * El editor (con Konva, la mayor parte del JavaScript) va en otro archivo: el
 * inicio no lo necesita. La promesa se reutiliza, así que precargarlo y
 * abrirlo lo descargan una sola vez.
 */
let editorModule: Promise<typeof import("./EditorShell")> | null = null;
const loadEditor = () => (editorModule ??= import("./EditorShell"));

/** Espera a que el navegador esté libre (Safari no tiene requestIdleCallback). */
const whenIdle = (callback: () => void) => {
  if (typeof window.requestIdleCallback === "function") {
    const id = window.requestIdleCallback(callback, { timeout: 3000 });
    return () => window.cancelIdleCallback(id);
  }
  const id = setTimeout(callback, 1500);
  return () => clearTimeout(id);
};

type EditorShellComponent = Awaited<ReturnType<typeof loadEditor>>["default"];

/**
 * El indicador de carga mientras se abre o se exporta algo. Va aparte para
 * que solo él se vuelva a renderizar al cambiar el estado, no toda la app.
 */
const StatusSpinner = () => {
  const label = useEditorStore((state) => STATUS_LABELS[state.status]);
  return label ? <Spinner label={label} /> : null;
};

/**
 * Shell de la aplicación: la pantalla de inicio y el editor.
 *
 * El inicio se pinta con lo mínimo y, en cuanto el navegador está libre, el
 * editor se descarga en segundo plano: al elegir una opción ya suele estar
 * listo. Si no lo está (red lenta), se ve "Cargando el editor" un momento.
 * Una vez abierto, el editor se queda montado (oculto en el inicio) para no
 * perder el documento ni sus rasters.
 */
function App() {
  const isEditorOpen = useEditorStore(selectIsEditorOpen);
  const hasSavedDrawing = useHasPendingDrawing();
  const drawingThumbnail = useDrawingThumbnail();
  const [EditorShell, setEditorShell] = useState<EditorShellComponent | null>(
    null
  );
  useKeyboardShortcuts();
  usePreventFileDropNavigation();

  useEffect(() => void lookForPendingDrawing(), []);

  useEffect(function removeLeftoverFiles() {
    // Sin prisa: cuando el navegador esté libre.
    return whenIdle(() => {
      removeLeftoverScratchFiles().catch((error: unknown) =>
        console.error(error)
      );
    });
  }, []);

  useEffect(function preloadEditor() {
    let isCancelled = false;
    const cancelIdle = whenIdle(() => {
      loadEditor()
        .then((module) => !isCancelled && setEditorShell(() => module.default))
        // Si falla aquí no pasa nada: se reintenta al abrir el editor.
        .catch(() => {});
    });
    return () => {
      isCancelled = true;
      cancelIdle();
    };
  }, []);

  useEffect(
    function loadEditorOnOpen() {
      if (!isEditorOpen || EditorShell) return;
      let isCancelled = false;
      loadEditor()
        .then((module) => !isCancelled && setEditorShell(() => module.default))
        .catch((error) => {
          console.error(error);
          editorModule = null; // permite reintentar
          toast.error("No se pudo cargar el editor");
          editorStore.getState().setMode("home");
        });
      return () => {
        isCancelled = true;
      };
    },
    [isEditorOpen, EditorShell]
  );

  return (
    <TooltipProvider>
      <div className={styles.app}>
        {EditorShell && <EditorShell isOpen={isEditorOpen} />}
        {isEditorOpen && !EditorShell && <Spinner label="Cargando el editor" />}
        {!isEditorOpen && (
          <HomeScreen
            hasSavedDrawing={hasSavedDrawing}
            thumbnail={drawingThumbnail}
            onOpenSavedDrawing={() => void openPendingDrawing()}
          />
        )}

        <ReleaseNotes />
        <StatusSpinner />
        <Toaster />
      </div>
    </TooltipProvider>
  );
}

export default App;
