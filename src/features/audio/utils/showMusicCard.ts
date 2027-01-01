import {
  ensureMusicCardFonts,
  loadMusicCardCover,
} from "../../../editor/elements/musicCard/musicCardAssets";
import { MUSIC_CARD_SIZES } from "../../../editor/elements/musicCard/musicCardSizes";
import type { MusicCardStyle } from "../../../editor/model/types";
import { editorStore } from "../../../editor/store/editorStore";
import { selectMusicCard } from "../../../editor/store/selectors";
import {
  centerInsideDocument,
  viewBesidePanel,
} from "../../../editor/stage/placeBesidePanel";
import {
  documentPointAtViewCenter,
  documentSizeInView,
  viewStore,
} from "../../../editor/stage/viewStore";

/** Cuánto ocupa una tarjeta nueva de lo que se ve del documento, como mucho. */
const NEW_CARD_FRACTION = 0.7;

/**
 * Dónde va una tarjeta nueva y con qué escala: en el centro de lo que se ve,
 * con el 70 % del ancho visible y sin pasarse del 70 % del alto. Si así se
 * saliera del documento (con la hoja del móvil abierta, solo se ve su parte
 * de arriba), se acerca lo justo para quedar dentro: lo de fuera no se
 * exportaría.
 */
const newCardPlacement = (style: MusicCardStyle, panel: DOMRect | null) => {
  const state = viewStore.getState();
  const view = panel ? viewBesidePanel(state, panel) : state;
  const visible = documentSizeInView(view);
  const { width, height } = MUSIC_CARD_SIZES[style];
  const scale = Math.min(
    (visible.width * NEW_CARD_FRACTION) / width,
    (visible.height * NEW_CARD_FRACTION) / height
  );
  const center = centerInsideDocument(
    documentPointAtViewCenter(view),
    { width: width * scale, height: height * scale },
    editorStore.getState().canvasSize
  );
  return { center, scale };
};

/**
 * Pone la tarjeta de la canción con ese estilo o, si ya está, se lo cambia.
 * Una nueva sale en el centro de lo que se ve junto al panel abierto
 * (`panel`), seleccionada y en modo Texto, para moverla enseguida. En
 * Reproductor se sigue ahí, donde se ve con el video. Antes se preparan la
 * carátula y las fuentes: así sale entera desde el primer momento.
 */
export const showMusicCard = async (
  style: MusicCardStyle,
  panel: DOMRect | null = null
) => {
  const state = editorStore.getState();
  if (selectMusicCard(state)) {
    state.setMusicCardStyle(style);
    return;
  }
  if (!state.audio) return;
  await Promise.all([
    state.audio.cover && loadMusicCardCover(state.audio.cover),
    ensureMusicCardFonts(),
  ]);
  const { addMusicCard, mode, setMode } = editorStore.getState();
  const id = addMusicCard({ style, ...newCardPlacement(style, panel) });
  if (id && mode !== "player") setMode("text");
};

/** Quita la tarjeta de la canción, si está («Sin tarjeta»). */
export const hideMusicCard = () => {
  const state = editorStore.getState();
  const card = selectMusicCard(state);
  if (card) state.removeElement(card.id);
};
