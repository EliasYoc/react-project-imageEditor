import { Palette } from "lucide-react";
import { IconButton } from "../../../../components/ui/Button";
import { ToolbarButton } from "../../../../components/ui/Toolbar";
import { isMusicCardElement } from "../../../../editor/model/types";
import { useEditorStore } from "../../../../editor/store/editorStore";
import { selectSelectedElement } from "../../../../editor/store/selectors";
import { MUSIC_CARD_TEXTS } from "../../constants/musicCardOptions";
import { audioPanelStore } from "../../stores/audioPanelStore";

/**
 * «Estilo de la tarjeta», en la barra de la tarjeta de la canción
 * seleccionada: abre el panel Audio, donde se eligen su estilo y su color.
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
        icon={Palette}
        aria-label={MUSIC_CARD_TEXTS.styleButton}
        onClick={() => audioPanelStore.getState().setIsOpen(true)}
      />
    </ToolbarButton>
  );
};

export default MusicCardStyleButton;
