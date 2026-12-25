import { CircleQuestionMark, ImagePlus, Plus } from "lucide-react";
import { useState } from "react";
import { IconButton } from "../../../../components/ui/Button";
import { Menu, type MenuItem } from "../../../../components/ui/Menu";
import { useInsertImage } from "../../hooks/useInsertImage";
import InsertHelpDialog from "../InsertHelpDialog/InsertHelpDialog";

export interface InsertMenuProps {
  /** Opciones de otras partes de la app, al final (p. ej. «Añadir audio»). */
  extraItems?: readonly MenuItem[];
}

/**
 * El menú "Insertar" (+): qué se puede insertar e insertar archivos
 * (uno o varios a la vez), y lo que añada la app (`extraItems`). Va en la cabecera, a la derecha del
 * selector de modo, en los dos modos; lo insertado se mueve en modo Texto,
 * así que insertar desde Dibujar pasa a él (`useInsertImage`). Usarlo
 * mientras se escribe termina la edición: crea otra cosa.
 */
const InsertMenu = ({ extraItems = [] }: InsertMenuProps) => {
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
    ...extraItems,
  ];

  return (
    <>
      <Menu
        trigger={<IconButton icon={Plus} aria-label="Insertar" size="sm" />}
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
