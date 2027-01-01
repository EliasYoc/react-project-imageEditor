import { Palette } from "lucide-react";
import { IconButton } from "../../../../components/ui/Button";
import { ToolbarButton } from "../../../../components/ui/Toolbar";
import { isMusicCardElement } from "../../../../editor/model/types";
import {
  editorStore,
  useEditorStore,
} from "../../../../editor/store/editorStore";
import { selectSelectedElement } from "../../../../editor/store/selectors";
import { MUSIC_CARD_TEXTS } from "../../constants/musicCardOptions";

/**
 * «Estilo de la tarjeta», en la barra de la tarjeta de la canción
 * seleccionada: abre el panel donde se eligen su estilo y su color (Audio o, en
 * un video, el suyo).
 * Con otro elemento seleccionado no sale.
 */
const MusicCardStyleButton = () => {
  const isCardSelected = useEditorStore((state) =>
    isMusicCardElement(selectSelectedElement(state))
  );
  if (!isCardSelected) return null;
  return (
    <ToolbarButton>
      <IconButton
        size="sm"
        icon={Palette}
        aria-label={MUSIC_CARD_TEXTS.styleButton}
        onClick={() => editorStore.getState().startAudioEditing()}
      />
    </ToolbarButton>
  );
};

export default MusicCardStyleButton;
