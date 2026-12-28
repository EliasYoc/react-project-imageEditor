import { CircleQuestionMark, Plus } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { IconButton } from "../../../../components/ui/Button";
import { Panel } from "../../../../components/ui/Panel";
import { useInsertImage } from "../../hooks/useInsertImage";
import { insertThemeFor } from "../../utils/insertThemeFor";
import InsertGrid, {
  type InsertOption,
  type InsertOptions,
} from "../InsertGrid/InsertGrid";
import InsertHelpDialog from "../InsertHelpDialog/InsertHelpDialog";

export interface InsertMenuProps {
  /** Las opciones de otras partes de la app («Archivos» es de esta). */
  options?: Omit<InsertOptions, "files">;
}

/**
 * El menú "Insertar" (+): archivos (uno o varios a la vez) y lo que añada la
 * app (`options`), en una rejilla de stickers que cambia de diseño cada mes.
 * Va en la cabecera, a la derecha del selector de modo, en los dos modos; lo
 * insertado se mueve en modo Texto, así que insertar desde Dibujar pasa a él
 * (`useInsertImage`). Usarlo mientras se escribe termina la edición: crea
 * otra cosa.
 */
const InsertMenu = ({ options }: InsertMenuProps) => {
  const [isOpen, setIsOpen] = useState(false);
  const [isHelpOpen, setIsHelpOpen] = useState(false);
  const [theme] = useState(() => insertThemeFor(new Date()));
  const triggerRef = useRef<HTMLButtonElement>(null);
  const { pickFiles, fileInput } = useInsertImage();

  useEffect(
    function downloadStickersBeforeOpening() {
      for (const src of theme.images) {
        const image = new Image();
        image.fetchPriority = "low";
        image.src = src;
      }
    },
    [theme]
  );

  const choose = (option: InsertOption) => {
    // Mientras se cierra (0,2 s) aún se puede tocar: un doble toque no la
    // elige dos veces.
    if (!isOpen) return;
    // Cerrado del todo antes de `onSelect`, y con el foco en su botón: si abre
    // un panel, al cerrarse devolverá el foco aquí y no a una opción que ya
    // no está. Tiene que ser en el mismo toque: el selector de archivos y el
    // sonido (iOS) lo piden.
    flushSync(() => setIsOpen(false));
    triggerRef.current?.focus();
    option.onSelect();
  };

  return (
    <>
      <IconButton
        ref={triggerRef}
        icon={Plus}
        aria-label="Insertar"
        aria-haspopup="dialog"
        size="sm"
        onClick={() => setIsOpen(true)}
      />
      <Panel
        open={isOpen}
        onOpenChange={setIsOpen}
        title="Insertar"
        icon={Plus}
        isCentered
        headerAction={
          <IconButton
            icon={CircleQuestionMark}
            aria-label="¿Qué puedo insertar?"
            aria-haspopup="dialog"
            onClick={() => setIsHelpOpen(true)}
          />
        }
      >
        <InsertGrid
          options={{ ...options, files: { onSelect: pickFiles } }}
          theme={theme}
          onChoose={choose}
        />
      </Panel>
      {fileInput}
      <InsertHelpDialog open={isHelpOpen} onOpenChange={setIsHelpOpen} />
    </>
  );
};

export default InsertMenu;
