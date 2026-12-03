import { useDeferredValue, ViewTransition, type ComponentType } from "react";
import { Toolbar } from "../components/ui/Toolbar";
import { useEditorStore, type EditorStore } from "../editor/store/editorStore";
import { selectSelectedText } from "../editor/store/selectors";
import { DrawingTools } from "../features/drawing";
import { TextToolbar } from "../features/text";
import styles from "./FooterToolbar.module.css";

type ToolbarKind = "draw" | "text";

/** Cada barra: su nombre (para los lectores de pantalla) y sus herramientas. */
const TOOLBARS: Record<ToolbarKind, { label: string; Tools: ComponentType }> = {
  draw: { label: "Herramientas de dibujo", Tools: DrawingTools },
  text: { label: "Herramientas de texto", Tools: TextToolbar },
};

/**
 * La barra que toca: en Dibujar, siempre la suya; en Texto, solo con un texto
 * seleccionado (con una imagen, un GIF, un sticker o nada, ninguna).
 */
const selectToolbarKind = (state: EditorStore): ToolbarKind | null => {
  if (state.mode === "draw") return "draw";
  if (state.mode === "text" && selectSelectedText(state)) return "text";
  return null;
};

/**
 * La barra de herramientas del pie, según el modo. Al cambiar de barra, la
 * que se va baja y se desvanece y la nueva sube y aparece, en el mismo sitio
 * (View Transitions del navegador, con `<ViewTransition>` de React). Donde el
 * navegador no las tiene, cambia de golpe.
 */
const FooterToolbar = () => {
  // React solo anima los cambios que llegan en una transición, y el store
  // cambia la barra en un render normal: con `useDeferredValue`, la barra
  // nueva llega en un render aparte, que sí es una transición.
  const kind = useDeferredValue(useEditorStore(selectToolbarKind));
  if (!kind) return null;

  const { label, Tools } = TOOLBARS[kind];
  return (
    // Con `key`, cambiar de barra quita una y pone otra: la que se quita sale
    // (`exit`) y la nueva entra (`enter`), cada una con su animación.
    <ViewTransition key={kind} enter={styles.enter} exit={styles.exit}>
      <Toolbar className={styles.toolbar} label={label}>
        <Tools />
      </Toolbar>
    </ViewTransition>
  );
};

export default FooterToolbar;
