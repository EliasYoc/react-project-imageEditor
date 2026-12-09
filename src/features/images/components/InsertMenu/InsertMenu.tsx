import { CircleQuestionMark, EllipsisVertical, ImagePlus } from "lucide-react";
import { useState } from "react";
import { IconButton } from "../../../../components/ui/Button";
import { Menu, type MenuItem } from "../../../../components/ui/Menu";
import { useInsertImage } from "../../hooks/useInsertImage";
import InsertHelpDialog from "../InsertHelpDialog/InsertHelpDialog";

/**
 * El menú "Más opciones" para insertar: qué se puede insertar e insertar
 * archivos (uno o varios a la vez). Va en la cabecera, a la derecha del
 * selector de modo, en los dos modos; lo insertado se mueve en modo Texto,
 * así que insertar desde Dibujar pasa a él (`useInsertImage`). Usarlo
 * mientras se escribe termina la edición: crea otra cosa.
 */
const InsertMenu = () => {
  const [isInsertHelpOpen, setIsInsertHelpOpen] = useState(false);
  const { pickFiles, fileInput } = useInsertImage();

  const items: MenuItem[] = [
    {
      label: "¿Qué puedo insertar?",
      icon: CircleQuestionMark,
      onSelect: () => setIsInsertHelpOpen(true),
      hasSeparatorAfter: true,
    },
    {
      label: "Insertar archivos",
      icon: ImagePlus,
      onSelect: pickFiles,
    },
  ];

  return (
    <>
      <Menu
        trigger={
          <IconButton
            icon={EllipsisVertical}
            aria-label="Más opciones"
            size="sm"
          />
        }
        items={items}
      />
      {fileInput}
      <InsertHelpDialog
        open={isInsertHelpOpen}
        onOpenChange={setIsInsertHelpOpen}
      />
    </>
  );
};

export default InsertMenu;
