import { useRef } from "react";
import { getActivity } from "../../../editor/hooks/useActivity";
import { addTextAtViewCenter } from "../utils/addTextAtViewCenter";

/**
 * «Agregar texto» de la barra: hace lo mismo que «Texto» de la cabecera
 * (`ModeSwitcher`). Si se estaba escribiendo otro texto, solo termina esa
 * edición, como tocar fuera; si no, agrega uno y abre su editor.
 *
 * Se mira al apretar y no al soltar: al apretar, el editor pierde el foco y
 * empieza a terminar, y en el clic ya no se sabría que se estaba escribiendo.
 */
export const useAddTextButton = () => {
  const wasWritingOnPressRef = useRef(false);

  const onPointerDown = () => {
    wasWritingOnPressRef.current = getActivity().isWriting;
  };

  const onClick = () => {
    const wasWriting = wasWritingOnPressRef.current;
    wasWritingOnPressRef.current = false;
    if (!wasWriting) addTextAtViewCenter();
  };

  return { onPointerDown, onClick };
};
