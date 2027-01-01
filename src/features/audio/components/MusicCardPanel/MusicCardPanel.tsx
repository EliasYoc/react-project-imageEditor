import { DiscAlbum } from "lucide-react";
import { Panel } from "../../../../components/ui/Panel";
import { MUSIC_CARD_TEXTS } from "../../constants/musicCardOptions";
import { useAudioPanel } from "../../hooks/useAudioPanel";
import MusicCardPicker from "../MusicCardPicker/MusicCardPicker";

/**
 * «Tarjeta de la canción», en un video: el estilo y el color de la tarjeta.
 * Ocupa el lugar del panel Audio, porque el trozo y el volumen se eligen en
 * Reproductor. Lo abren el disco de Reproductor y, en Texto, «Estilo de la
 * tarjeta».
 */
const MusicCardPanel = () => {
  const { isOpen, onOpenChange } = useAudioPanel();
  return (
    <Panel
      open={isOpen}
      onOpenChange={onOpenChange}
      title={MUSIC_CARD_TEXTS.panelTitle}
      icon={DiscAlbum}
    >
      <MusicCardPicker />
    </Panel>
  );
};

export default MusicCardPanel;
