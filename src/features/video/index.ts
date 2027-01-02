// Lo que el resto de la app usa de la sección «Reproductor».
export { default as PlayOverlay } from "./components/PlayOverlay/PlayOverlay";
export { default as PlayerControls } from "./components/PlayerControls/PlayerControls";
export { default as PlayerTimeline } from "./components/PlayerTimeline/PlayerTimeline";

export { selectStrip, watchSelectedStrip } from "./stores/selectedStripStore";
export { handlePlayerTap } from "./utils/handlePlayerTap";
export { toggleDocumentPlayback } from "./utils/playback";
