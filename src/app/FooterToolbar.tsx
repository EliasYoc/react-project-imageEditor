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
 * La barra de herramientas del pie, según el modo. Al cambiar de una barra a
 * otra, solo cambia la cápsula: pasa del ancho y el alto de una a los de la
 * otra, con lo de la nueva ya dentro. Si antes o después no hay barra, sube y
 * aparece o baja y se desvanece. Son View Transitions del navegador, con
 * `<ViewTransition>` de React; donde el navegador no las tiene, cambia de
 * golpe.
 */
const FooterToolbar = () => {
  // React solo anima los cambios que llegan en una transición, y el store
  // cambia la barra en un render normal: con `useDeferredValue`, la barra
  // nueva llega en un render aparte, que sí es una transición.
  const kind = useDeferredValue(useEditorStore(selectToolbarKind));
  if (!kind) return null;

  const { label, Tools } = TOOLBARS[kind];
  return (
    // Con `key`, cambiar de barra quita una y pone otra. Con el mismo `name`,
    // el navegador las toma por la misma cápsula, que cambia de tamaño
    // (`share`). Si solo hay una, entra (`enter`) o sale (`exit`). Los cambios
    // dentro de una barra (negrita, color…) no se animan (`update="none"`):
    // `TextToolbar` se vuelve a pintar en una transición con cada cambio del
    // texto, y React animaría la barra entera cada vez.
    <ViewTransition
      key={kind}
      name="footer-toolbar"
      share={styles.morph}
      enter={styles.enter}
      exit={styles.exit}
      update="none"
    >
      <Toolbar className={styles.toolbar} label={label}>
        <Tools />
      </Toolbar>
    </ViewTransition>
  );
};

export default FooterToolbar;
