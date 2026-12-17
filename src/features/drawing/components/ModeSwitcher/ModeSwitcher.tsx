import { Brush, Type } from "lucide-react";
import { useRef, type ReactNode } from "react";
import {
  Segmented,
  type SegmentedItem,
} from "../../../../components/ui/Segmented";
import type { Mode } from "../../../../editor/model/types";
import { getActivity } from "../../../../editor/hooks/useActivity";
import { useEditorStore } from "../../../../editor/store/editorStore";
import { addTextAtViewCenter } from "../../../text";

type EditorMode = Exclude<Mode, "home">;

const MODES: readonly SegmentedItem<EditorMode>[] = [
  { value: "draw", label: "Dibujar", icon: Brush },
  { value: "text", label: "Texto", icon: Type },
];

/**
 * Cambia entre los modos "Dibujar" y "Texto", en el centro de la cabecera.
 * Con `isIconOnly` (el móvil) solo muestra los iconos: el nombre queda para el
 * lector de pantalla. `trailing` va a la derecha de "Texto", sobre el mismo
 * fondo (el botón "Fondo", que pone el shell).
 *
 * Pulsar "Texto" agrega un texto y abre su editor: desde Dibujar, además,
 * pasa a modo Texto (para mover un texto que ya existe, basta con hacer clic
 * sobre él en el lienzo). Mientras se escribe otro, no agrega: solo termina
 * esa edición, como tocar fuera.
 *
 * Mientras se escribe, "Dibujar" cambia de modo ya al apretar, cuando el
 * editor termina: un texto nuevo vacío desaparece entonces y, si se esperase
 * al clic, hasta soltar se quedaría en Texto sin barra. La barra de abajo
 * saldría y volvería a entrar en vez de solo cambiar de ancho.
 */
const ModeSwitcher = ({
  isIconOnly = false,
  trailing,
}: {
  isIconOnly?: boolean;
  trailing?: ReactNode;
}) => {
  const mode = useEditorStore((state) => state.mode);
  const setMode = useEditorStore((state) => state.setMode);
  // Al apretar, el editor pierde el foco y termina antes del clic: si se
  // estaba escribiendo se mira al apretar, no al soltar.
  const wasWritingOnPressRef = useRef(false);

  const onPress = (pressed: EditorMode) => {
    const { isWriting } = getActivity();
    wasWritingOnPressRef.current = isWriting;
    if (isWriting && pressed === "draw") setMode("draw");
  };

  const addTextOnTextPress = (pressed: EditorMode) => {
    const wasWriting = wasWritingOnPressRef.current;
    wasWritingOnPressRef.current = false;
    if (pressed !== "text" || wasWriting) return;
    setMode("text");
    addTextAtViewCenter();
  };

  return (
    <Segmented
      label="Modo"
      size="sm"
      isIconOnly={isIconOnly}
      value={mode === "home" ? null : mode}
      onChange={setMode}
      onItemPress={addTextOnTextPress}
      onItemPointerDown={onPress}
      items={MODES}
      trailing={trailing}
    />
  );
};

export default ModeSwitcher;
