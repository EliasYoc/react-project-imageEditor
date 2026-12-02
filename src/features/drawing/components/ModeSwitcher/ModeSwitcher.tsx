import { Brush, Type } from "lucide-react";
import { useRef } from "react";
import {
  Segmented,
  type SegmentedItem,
} from "../../../../components/ui/Segmented";
import type { Mode } from "../../../../editor/model/types";
import {
  editorStore,
  useEditorStore,
} from "../../../../editor/store/editorStore";
import { addTextAtViewCenter } from "../../../text";
import styles from "./ModeSwitcher.module.css";

type EditorMode = Exclude<Mode, "home">;

const MODES: readonly SegmentedItem<EditorMode>[] = [
  { value: "draw", label: "Dibujar", icon: Brush },
  { value: "text", label: "Texto", icon: Type },
];

/**
 * Cambia entre los modos "Dibujar" y "Texto", en el centro de la cabecera.
 * Con `isIconOnly` (el móvil) solo muestra los iconos: el nombre queda para el
 * lector de pantalla.
 *
 * Desde Dibujar, "Texto" solo cambia de modo (así se puede mover un texto que
 * ya existe). Ya en modo Texto, pulsarlo agrega un texto y abre su editor;
 * mientras se escribe otro, no: solo termina esa edición, como tocar fuera.
 */
const ModeSwitcher = ({ isIconOnly = false }: { isIconOnly?: boolean }) => {
  const mode = useEditorStore((state) => state.mode);
  const setMode = useEditorStore((state) => state.setMode);
  // Al apretar, el editor pierde el foco y termina antes del clic: si se
  // estaba escribiendo se mira al apretar, no al soltar.
  const wasEditingOnPressRef = useRef(false);

  const rememberIfEditing = () => {
    wasEditingOnPressRef.current =
      editorStore.getState().editingTextId !== null;
  };

  const addTextOnTextPress = (pressed: EditorMode) => {
    const wasEditing = wasEditingOnPressRef.current;
    wasEditingOnPressRef.current = false;
    // `mode` es el de este render: el de antes de pulsar, aunque `onChange`
    // ya haya cambiado el modo en el store.
    const wasTextMode = mode === "text";
    if (pressed === "text" && wasTextMode && !wasEditing) addTextAtViewCenter();
  };

  return (
    <div className={styles.switcher} onPointerDownCapture={rememberIfEditing}>
      <Segmented
        label="Modo"
        size="sm"
        isIconOnly={isIconOnly}
        value={mode === "home" ? null : mode}
        onChange={setMode}
        onItemPress={addTextOnTextPress}
        items={MODES}
      />
    </div>
  );
};

export default ModeSwitcher;
