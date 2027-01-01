import { DiscAlbum } from "lucide-react";
import { IconButton } from "../../../../components/ui/Button";
import { editorStore } from "../../../../editor/store/editorStore";
import { MUSIC_CARD_TEXTS } from "../../constants/musicCardOptions";

/** El disco de Reproductor: abre el panel de la tarjeta de la canción. */
const MusicCardButton = () => (
  <IconButton
    icon={DiscAlbum}
    size="sm"
    aria-label={MUSIC_CARD_TEXTS.panelTitle}
    aria-haspopup="dialog"
    tooltipSide="top"
    onClick={() => editorStore.getState().startAudioEditing()}
  />
);

export default MusicCardButton;
