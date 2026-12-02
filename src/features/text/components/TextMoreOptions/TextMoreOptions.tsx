import { CircleQuestionMark, EllipsisVertical, ImagePlus } from "lucide-react";
import { useState } from "react";
import { IconButton } from "../../../../components/ui/Button";
import { Menu, type MenuItem } from "../../../../components/ui/Menu";
import { InsertHelpDialog, useInsertImage } from "../../../images";

/**
 * El menú "Más opciones" del modo Texto: qué se puede insertar e insertar un
 * archivo. Va en la cabecera, a la derecha del selector de modo. Usarlo
 * mientras se escribe termina la edición: crea otra cosa.
 */
const TextMoreOptions = () => {
  const [isInsertHelpOpen, setIsInsertHelpOpen] = useState(false);
  const { pickImage, fileInput } = useInsertImage();

  const items: MenuItem[] = [
    {
      label: "¿Qué puedo insertar?",
      icon: CircleQuestionMark,
      onSelect: () => setIsInsertHelpOpen(true),
      hasSeparatorAfter: true,
    },
    {
      label: "Insertar archivo",
      icon: ImagePlus,
      onSelect: pickImage,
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

export default TextMoreOptions;
