import { Pencil } from "lucide-react";
import { IconButton } from "../../../../components/ui/Button";
import { ToolbarButton } from "../../../../components/ui/Toolbar";
import { isPhotoFrameElement } from "../../../../editor/model/types";
import {
  editorStore,
  useEditorStore,
} from "../../../../editor/store/editorStore";
import { selectSelectedElement } from "../../../../editor/store/selectors";
import { PHOTO_FRAME_TEXTS } from "../../constants/photoFrameTexts";

/** Abre el panel del marco seleccionado. */
const startEditingSelected = () => {
  const { selectedElementId, startPhotoFrameEditing } = editorStore.getState();
  if (selectedElementId) startPhotoFrameEditing(selectedElementId);
};

/**
 * «Editar el marco», en la barra del marco seleccionado: abre su panel. Con
 * otro elemento seleccionado no sale.
 */
const PhotoFrameEditButton = () => {
  const isFrameSelected = useEditorStore((state) =>
    isPhotoFrameElement(selectSelectedElement(state))
  );
  if (!isFrameSelected) return null;
  return (
    <ToolbarButton>
      <IconButton
        size="sm"
        icon={Pencil}
        aria-label={PHOTO_FRAME_TEXTS.edit}
        onClick={startEditingSelected}
      />
    </ToolbarButton>
  );
};

export default PhotoFrameEditButton;
