import {
  BrushCleaning,
  Coffee,
  Download,
  EllipsisVertical,
  House,
  Keyboard,
  Megaphone,
  Redo2,
  Trash2,
  TriangleAlert,
  Undo2,
} from "lucide-react";
import { useState, type ReactNode } from "react";
import { useUiStore } from "../../../app/uiStore";
import { IconButton } from "../../../components/ui/Button";
import { ConfirmDialog } from "../../../components/ui/Dialog";
import {
  Menu,
  type MenuItem,
  type MenuNotice,
} from "../../../components/ui/Menu";
import { Toolbar, ToolbarButton } from "../../../components/ui/Toolbar";
import { useEditorStore } from "../../../editor/store/editorStore";
import {
  selectCanRedo,
  selectCanUndo,
  selectHasEdits,
  selectHasPhoto,
  selectHasVideo,
} from "../../../editor/store/selectors";
import { classNames } from "../../../lib/classNames";
import { KOFI_LABEL, KOFI_URL } from "../../../lib/site";
import {
  DESKTOP_QUERY,
  HOVER_QUERY,
  useMediaQuery,
} from "../../../hooks/useMediaQuery";
import { useIsOutOfSpace } from "../../autosave";
import { ExportDialog } from "../../export";
import { openReleaseNotes } from "../../release-notes";
import { SHORTCUT_LABELS } from "../../shortcuts";
import {
  APP_VERSION_LABEL,
  UpdateButton,
  useCheckForUpdatesItem,
} from "../../update";
import styles from "./EditorHeader.module.css";

const OUT_OF_SPACE_NOTICE: MenuNotice = {
  title: "No hay espacio suficiente",
  text: "Puedes editar, pero si recargas se perderán los cambios, y puede que no puedas exportar. Libera espacio en este dispositivo.",
};

const openInNewTab = (url: string | null) => {
  if (url) window.open(url, "_blank", "noopener,noreferrer");
};

/**
 * Cabecera del editor. Es transparente y flota sobre el lienzo: cada grupo de
 * botones lleva su propio fondo, como la barra inferior. Sus botones de icono
 * de los lados son del tamaño «md» de `IconButton` en escritorio y «sm» en el
 * móvil. Se oculta con las barras (menú de la vista → "Ocultar las barras").
 * - a la izquierda, deshacer y rehacer;
 * - en el centro, lo que pase el shell (el selector de modo con "Fondo" y el
 *   menú "Insertar") y, flotando debajo sin ocupar sitio en la cabecera,
 *   "Actualizar" (solo si hay una versión nueva de la app) y lo que pase el
 *   shell en `below` (la píldora del audio);
 * - a la derecha, el menú ⋮, con volver al inicio (el documento se conserva),
 *   buscar una versión nueva de la app (si hay service worker), las novedades,
 *   Exportar (también Ctrl/⌘ + S), los atajos, dejar una propina en Ko-fi (en
 *   otra pestaña; solo si hay `KOFI_URL`), borrar el dibujo (se puede deshacer)
 *   y borrar todo definitivamente (también el fondo de color, el audio y el
 *   historial). Al final, la versión de la app (fecha y hora de su build). Si
 *   el dibujo no se puede guardar por falta de espacio, el botón lleva un
 *   aviso y encima del menú se explica.
 */
export interface EditorHeaderProps {
  center?: ReactNode;
  /** Flota bajo el centro, debajo de "Actualizar" (p. ej. la píldora del audio). */
  below?: ReactNode;
}

const EditorHeader = ({ center, below }: EditorHeaderProps) => {
  const hasContent = useEditorStore((state) => state.log.length > 0);
  const canUndo = useEditorStore(selectCanUndo);
  const canRedo = useEditorStore(selectCanRedo);
  const isExporting = useEditorStore(
    (state) => state.status === "exporting" || state.status === "exportingVideo"
  );
  const setMode = useEditorStore((state) => state.setMode);
  const undo = useEditorStore((state) => state.undo);
  const redo = useEditorStore((state) => state.redo);
  const clearLog = useEditorStore((state) => state.clearLog);
  const resetDrawing = useEditorStore((state) => state.resetDrawing);
  const hasAnythingToReset = useEditorStore(selectHasEdits);
  const hasVideo = useEditorStore(selectHasVideo);
  const keptBackgroundText = useEditorStore((state) => {
    if (state.videoClip) return " El video se queda, entero y con su volumen.";
    if (selectHasVideo(state)) return " El video se queda.";
    return selectHasPhoto(state) ? " La foto se queda." : "";
  });

  const isExportOpen = useUiStore((state) => state.dialog === "export");
  const openDialog = useUiStore((state) => state.openDialog);
  const closeDialog = useUiStore((state) => state.closeDialog);
  const areBarsHidden = useUiStore((state) => state.areBarsHidden);
  // Los atajos solo tienen sentido con teclado y ratón (no en el móvil).
  const hasKeyboard = useMediaQuery(HOVER_QUERY);
  const iconSize = useMediaQuery(DESKTOP_QUERY) ? "md" : "sm";

  const [isClearOpen, setIsClearOpen] = useState(false);
  const [isResetOpen, setIsResetOpen] = useState(false);
  const checkForUpdatesItem = useCheckForUpdatesItem();
  const isOutOfSpace = useIsOutOfSpace();

  const menuItems: MenuItem[] = [
    {
      label: "Volver al inicio",
      icon: House,
      onSelect: () => setMode("home"),
    },
    ...(checkForUpdatesItem ? [checkForUpdatesItem] : []),
    {
      label: "Novedades",
      icon: Megaphone,
      onSelect: () => void openReleaseNotes(),
    },
    {
      label: isExporting ? "Exportando…" : "Exportar",
      icon: Download,
      disabled: isExporting,
      onSelect: () => openDialog("export"),
    },
    ...(hasKeyboard
      ? [
          {
            label: "Atajos de teclado",
            icon: Keyboard,
            onSelect: () => openDialog("shortcuts"),
          },
        ]
      : []),
    ...(KOFI_URL
      ? [
          {
            label: KOFI_LABEL,
            icon: Coffee,
            onSelect: () => openInNewTab(KOFI_URL),
          },
        ]
      : []),
    {
      label: "Borrar el dibujo",
      icon: Trash2,
      isDanger: true,
      disabled: !hasContent,
      onSelect: () => setIsClearOpen(true),
    },
    {
      label: "Borrar todo definitivamente",
      icon: BrushCleaning,
      isDanger: true,
      disabled: !hasAnythingToReset,
      onSelect: () => setIsResetOpen(true),
    },
  ];

  return (
    <header
      className={styles.header}
      data-hidden={areBarsHidden || undefined}
      data-has-player={hasVideo || undefined}
      // Oculta: fuera del orden de Tab y de los lectores de pantalla.
      inert={areBarsHidden}
    >
      <Toolbar
        label="Deshacer y rehacer"
        className={classNames(styles.start, styles.group)}
      >
        {/* Siempre visibles (deshabilitados si no hay nada): así los botones
            no cambian de sitio mientras se dibuja. */}
        <ToolbarButton>
          <IconButton
            icon={Undo2}
            size={iconSize}
            aria-label="Deshacer"
            shortcut={SHORTCUT_LABELS.undo}
            disabled={!canUndo}
            onClick={undo}
          />
        </ToolbarButton>
        <ToolbarButton>
          <IconButton
            icon={Redo2}
            size={iconSize}
            aria-label="Rehacer"
            shortcut={SHORTCUT_LABELS.redo}
            disabled={!canRedo}
            onClick={redo}
          />
        </ToolbarButton>
      </Toolbar>

      <div className={styles.center}>
        {center && (
          <div className={classNames(styles.centerGroup, styles.group)}>
            {center}
          </div>
        )}
        <div className={styles.below}>
          <UpdateButton />
          {below}
        </div>
      </div>

      <div className={styles.end}>
        <Toolbar label="Opciones del documento" className={styles.group}>
          <Menu
            trigger={
              <ToolbarButton>
                <IconButton
                  icon={EllipsisVertical}
                  aria-label={
                    isOutOfSpace
                      ? `Más opciones. ${OUT_OF_SPACE_NOTICE.title}`
                      : "Más opciones"
                  }
                  title="Más opciones"
                  badge={isOutOfSpace ? TriangleAlert : undefined}
                  size={iconSize}
                />
              </ToolbarButton>
            }
            items={menuItems}
            footer={APP_VERSION_LABEL}
            notice={isOutOfSpace ? OUT_OF_SPACE_NOTICE : undefined}
          />
        </Toolbar>
      </div>

      <ExportDialog
        open={isExportOpen}
        onOpenChange={(open) => (open ? openDialog("export") : closeDialog())}
      />
      <ConfirmDialog
        open={isClearOpen}
        onOpenChange={setIsClearOpen}
        title="¿Borrar el dibujo?"
        description="Se borrarán los trazos, los textos y todo lo que hayas insertado. Podrás recuperarlo con Deshacer."
        confirmLabel="Borrar"
        isDestructive
        onConfirm={clearLog}
      />
      <ConfirmDialog
        open={isResetOpen}
        onOpenChange={setIsResetOpen}
        title="¿Borrar todo definitivamente?"
        description={`Se borrará toda la edición, también el fondo de color y el audio. No podrás recuperar nada.${keptBackgroundText}`}
        confirmLabel="Borrar todo"
        isDestructive
        onConfirm={resetDrawing}
      />
    </header>
  );
};

export default EditorHeader;
