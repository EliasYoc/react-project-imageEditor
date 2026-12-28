import { IconButton } from "../../../../components/ui/Button";
import { ADD_TEXT_LABEL, AddTextIcon } from "../../constants/textToolbar";
import { useAddTextButton } from "../../hooks/useAddTextButton";

/**
 * «Agregar texto», el botón redondo al lado de la barra del modo Texto (su
 * sitio y su fondo los pone `FooterToolbar`). Mientras se escribe, pulsarlo
 * termina la edición, como «Texto» de la cabecera.
 */
const AddTextButton = () => {
  const { onPointerDown, onClick } = useAddTextButton();
  return (
    <IconButton
      icon={AddTextIcon}
      aria-label={ADD_TEXT_LABEL}
      onPointerDown={onPointerDown}
      onClick={onClick}
    />
  );
};

export default AddTextButton;
